"use client";

import { useState } from "react";
import { PlayCircle, Loader2, AlertTriangle, ShieldAlert } from "lucide-react";
import {
  SYMPTOM_BUCKETS,
  BUCKET_LABELS,
  type SymptomBucket,
} from "@openscope/taxonomy";

/**
 * Safety Interrupt Response
 * Returned when emergency indicators are detected - NO routing performed
 */
interface SafetyInterruptResult {
  request_id: string;
  type: "SAFETY_INTERRUPT";
  routing_performed: false;
  message: string;
  instructions: string[];
  tenant: {
    id: string;
    name: string;
    slug: string;
  };
  input: {
    zip: string;
    bucket: string;
    bucket_label: string;
    user_marked_emergency: boolean;
    red_flag: boolean;
  };
  explanation: {
    reason: "user_marked_emergency" | "red_flag" | "both";
    description: string;
    action_taken: string;
  };
  timing: {
    duration_ms: number;
  };
}

/**
 * Routing Success Response
 * Returned for non-emergency routing
 */
interface RoutingSuccessResult {
  request_id: string;
  type: "ROUTING_SUCCESS";
  routing_performed: true;
  destinations: Array<{
    id: string;
    name: string;
    service_line: string;
    phone?: string;
    requires_provider_selection?: boolean;
    match_reason: string;
  }>;
  tenant: {
    id: string;
    name: string;
    slug: string;
  };
  input: {
    zip: string;
    bucket: string;
    bucket_label: string;
    user_marked_emergency: boolean;
    red_flag: boolean;
  };
  explanation: {
    steps: Array<{
      step: number;
      action: string;
      result: string;
      matched: boolean;
    }>;
    applied_bucket_rule?: {
      id: string;
      bucket: string;
      preferred_service_lines: string[];
    };
    applied_policy?: {
      id: string;
      name: string;
      fallback_chain: string[];
    };
    zip_coverage: {
      zip: string;
      available_service_lines: string[];
      total_destinations: number;
    };
  };
  timing: {
    duration_ms: number;
  };
}

type SimulationResult = SafetyInterruptResult | RoutingSuccessResult;

export default function SimulationPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SimulationResult | null>(null);

  async function handleSimulate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);

    const formData = new FormData(e.currentTarget);
    const data = {
      tenant_slug: formData.get("tenant_slug") as string,
      zip: formData.get("zip") as string,
      bucket: formData.get("bucket") as string,
      user_marked_emergency: formData.get("user_marked_emergency") === "on",
      red_flag: formData.get("red_flag") === "on",
    };

    try {
      const routingApiUrl =
        process.env.NEXT_PUBLIC_ROUTING_API_URL ?? "http://localhost:7071";

      const res = await fetch(`${routingApiUrl}/routing/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      const body = await res.json();

      if (!res.ok) {
        throw new Error(body.error || "Simulation failed");
      }

      setResult(body);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const isSafetyInterrupt = result?.type === "SAFETY_INTERRUPT";

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900">Routing Simulation</h1>
        <p className="text-slate-600 mt-1">
          Test non-emergent routing configuration with different inputs
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Input Form */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-6">
            Simulation Input
          </h2>

          <form onSubmit={handleSimulate} className="space-y-6">
            <div>
              <label
                htmlFor="tenant_slug"
                className="block text-sm font-medium text-slate-700 mb-2"
              >
                Tenant Slug *
              </label>
              <input
                type="text"
                id="tenant_slug"
                name="tenant_slug"
                required
                placeholder="acme"
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div>
              <label
                htmlFor="zip"
                className="block text-sm font-medium text-slate-700 mb-2"
              >
                ZIP Code *
              </label>
              <input
                type="text"
                id="zip"
                name="zip"
                required
                maxLength={5}
                pattern="[0-9]{5}"
                placeholder="10001"
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div>
              <label
                htmlFor="bucket"
                className="block text-sm font-medium text-slate-700 mb-2"
              >
                Symptom Bucket *
              </label>
              <select
                id="bucket"
                name="bucket"
                required
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                {Object.entries(SYMPTOM_BUCKETS).map(([key, value]) => (
                  <option key={value} value={value}>
                    {BUCKET_LABELS[value as SymptomBucket]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-3">
              <p className="text-sm font-medium text-slate-700">
                Safety Interrupt Triggers
              </p>
              <p className="text-xs text-slate-500">
                If either is checked, routing will be skipped and a safety message shown.
              </p>
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="user_marked_emergency"
                  name="user_marked_emergency"
                  className="w-4 h-4 text-red-600 border-slate-300 rounded focus:ring-red-500"
                />
                <label
                  htmlFor="user_marked_emergency"
                  className="text-sm text-slate-700"
                >
                  User marked emergency
                </label>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="red_flag"
                  name="red_flag"
                  className="w-4 h-4 text-red-600 border-slate-300 rounded focus:ring-red-500"
                />
                <label htmlFor="red_flag" className="text-sm text-slate-700">
                  Symptom engine red flag
                </label>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <PlayCircle className="w-5 h-5" />
              )}
              {loading ? "Simulating..." : "Run Simulation"}
            </button>
          </form>

          {error && (
            <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
              {error}
            </div>
          )}
        </div>

        {/* Results */}
        <div className="space-y-6">
          {result && isSafetyInterrupt && (
            <>
              {/* Safety Interrupt Display */}
              <div className="bg-red-50 rounded-xl shadow-sm border border-red-300 p-6">
                <div className="flex items-start gap-4">
                  <div className="flex-shrink-0">
                    <ShieldAlert className="w-10 h-10 text-red-600" />
                  </div>
                  <div className="flex-1">
                    <h2 className="text-lg font-bold text-red-900 mb-2">
                      Safety Interrupt Triggered
                    </h2>
                    <p className="text-red-800 font-medium mb-4">
                      Routing was NOT performed
                    </p>

                    <div className="bg-red-100 rounded-lg p-4 mb-4">
                      <p className="text-sm font-medium text-red-900 mb-1">
                        Trigger Reason
                      </p>
                      <p className="text-red-800">
                        {(result as SafetyInterruptResult).explanation.description}
                      </p>
                    </div>

                    <div className="bg-white rounded-lg p-4 border border-red-200">
                      <p className="text-sm font-medium text-slate-900 mb-2">
                        Message Displayed to User
                      </p>
                      <p className="text-slate-700 mb-4">
                        {(result as SafetyInterruptResult).message}
                      </p>

                      <p className="text-sm font-medium text-slate-900 mb-2">
                        Instructions
                      </p>
                      <ul className="list-disc list-inside text-slate-700 space-y-1">
                        {(result as SafetyInterruptResult).instructions.map(
                          (instruction, i) => (
                            <li key={i}>{instruction}</li>
                          )
                        )}
                      </ul>
                    </div>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-red-200 text-xs text-red-600">
                  Request ID: {result.request_id} • Duration:{" "}
                  {result.timing.duration_ms}ms
                </div>
              </div>

              {/* Input Summary */}
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
                <h2 className="text-lg font-semibold text-slate-900 mb-4">
                  Simulation Input
                </h2>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Tenant</span>
                    <span className="font-medium">{result.tenant.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">ZIP</span>
                    <span className="font-medium">{result.input.zip}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Bucket</span>
                    <span className="font-medium">{result.input.bucket_label}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">User Marked Emergency</span>
                    <span
                      className={`font-medium ${result.input.user_marked_emergency ? "text-red-600" : ""}`}
                    >
                      {result.input.user_marked_emergency ? "Yes" : "No"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Red Flag</span>
                    <span
                      className={`font-medium ${result.input.red_flag ? "text-red-600" : ""}`}
                    >
                      {result.input.red_flag ? "Yes" : "No"}
                    </span>
                  </div>
                </div>
              </div>
            </>
          )}

          {result && !isSafetyInterrupt && (
            <>
              {/* Routing Success Display */}
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
                <h2 className="text-lg font-semibold text-slate-900 mb-4">
                  Routing Result
                </h2>

                <div className="space-y-4">
                  <div>
                    <p className="text-sm text-slate-500">Tenant</p>
                    <p className="font-medium">{result.tenant.name}</p>
                  </div>

                  <div>
                    <p className="text-sm text-slate-500">Input</p>
                    <p>
                      ZIP: {result.input.zip} • Bucket: {result.input.bucket_label}
                    </p>
                  </div>

                  <div>
                    <p className="text-sm text-slate-500 mb-2">
                      Destinations (
                      {(result as RoutingSuccessResult).destinations.length})
                    </p>
                    {(result as RoutingSuccessResult).destinations.length ===
                    0 ? (
                      <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                        <div className="flex items-center gap-2 text-amber-700">
                          <AlertTriangle className="w-4 h-4" />
                          <span>No destinations found for this configuration</span>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {(result as RoutingSuccessResult).destinations.map(
                          (d) => (
                            <div
                              key={d.id}
                              className="p-3 bg-slate-50 rounded-lg border border-slate-200"
                            >
                              <p className="font-medium">{d.name}</p>
                              <p className="text-sm text-slate-500">
                                {d.service_line} • {d.match_reason}
                              </p>
                              {d.requires_provider_selection && (
                                <p className="text-xs text-purple-600 mt-1">
                                  ℹ️ Requires provider selection
                                </p>
                              )}
                            </div>
                          )
                        )}
                      </div>
                    )}
                  </div>

                  <div className="text-xs text-slate-400">
                    Request ID: {result.request_id} • Duration:{" "}
                    {result.timing.duration_ms}ms
                  </div>
                </div>
              </div>

              {/* Explanation Steps */}
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
                <h2 className="text-lg font-semibold text-slate-900 mb-4">
                  Resolution Steps
                </h2>
                <ol className="space-y-3">
                  {(result as RoutingSuccessResult).explanation.steps.map(
                    (step) => (
                      <li
                        key={step.step}
                        className={`flex items-start gap-3 ${
                          step.matched ? "text-slate-900" : "text-slate-500"
                        }`}
                      >
                        <span
                          className={`flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium ${
                            step.matched
                              ? "bg-green-100 text-green-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {step.step}
                        </span>
                        <div>
                          <p className="font-medium">{step.action}</p>
                          <p className="text-sm">{step.result}</p>
                        </div>
                      </li>
                    )
                  )}
                </ol>
              </div>
            </>
          )}

          {!result && !error && (
            <div className="bg-slate-50 rounded-xl border border-slate-200 p-12 text-center">
              <PlayCircle className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500">
                Configure inputs and run a simulation to see results
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
