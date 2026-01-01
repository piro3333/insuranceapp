"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Save, Plus, X } from "lucide-react";
import {
  SYMPTOM_BUCKETS,
  BUCKET_LABELS,
  SERVICE_LINES,
  SERVICE_LINE_LABELS,
  type SymptomBucket,
  type ServiceLine,
} from "@openscope/taxonomy";

interface Tenant {
  id: string;
  name: string;
  slug: string;
}

export default function NewBucketRulePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [selectedServiceLines, setSelectedServiceLines] = useState<string[]>([]);

  useEffect(() => {
    fetch("/api/tenants")
      .then((res) => res.json())
      .then((data) => setTenants(data.tenants ?? []))
      .catch((err) => console.error("Failed to load tenants:", err));
  }, []);

  function addServiceLine(sl: string) {
    if (!selectedServiceLines.includes(sl)) {
      setSelectedServiceLines([...selectedServiceLines, sl]);
    }
  }

  function removeServiceLine(sl: string) {
    setSelectedServiceLines(selectedServiceLines.filter((s) => s !== sl));
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (selectedServiceLines.length === 0) {
      setError("Select at least one preferred service line");
      setLoading(false);
      return;
    }

    const formData = new FormData(e.currentTarget);
    const data = {
      tenant_id: formData.get("tenant_id") as string,
      bucket: formData.get("bucket") as string,
      preferred_service_lines: selectedServiceLines,
      priority: parseInt(formData.get("priority") as string) || 100,
      description: formData.get("description") as string || undefined,
    };

    try {
      const res = await fetch("/api/bucket-rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.error || "Failed to create bucket rule");
      }

      router.push("/bucket-routing");
      router.refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <div className="mb-8">
        <Link
          href="/bucket-routing"
          className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900 mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Bucket Routing
        </Link>
        <h1 className="text-3xl font-bold text-slate-900">New Bucket Rule</h1>
        <p className="text-slate-600 mt-1">
          Configure routing preferences for a symptom bucket
        </p>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 max-w-2xl">
        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="tenant_id"
              className="block text-sm font-medium text-slate-700 mb-2"
            >
              Tenant *
            </label>
            <select
              id="tenant_id"
              name="tenant_id"
              required
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">Select a tenant...</option>
              {tenants.map((tenant) => (
                <option key={tenant.id} value={tenant.id}>
                  {tenant.name} ({tenant.slug})
                </option>
              ))}
            </select>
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
              {Object.values(SYMPTOM_BUCKETS).map((bucket) => (
                <option key={bucket} value={bucket}>
                  {BUCKET_LABELS[bucket as SymptomBucket]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Preferred Service Lines (in order) *
            </label>

            {/* Selected service lines */}
            {selectedServiceLines.length > 0 && (
              <div className="mb-3 space-y-2">
                {selectedServiceLines.map((sl, index) => (
                  <div
                    key={sl}
                    className="flex items-center justify-between p-3 bg-blue-50 rounded-lg"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-sm flex items-center justify-center">
                        {index + 1}
                      </span>
                      <span className="font-medium">
                        {SERVICE_LINE_LABELS[sl as ServiceLine]}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeServiceLine(sl)}
                      className="text-red-500 hover:text-red-700"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Add service line */}
            <div className="flex gap-2">
              <select
                className="flex-1 px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                onChange={(e) => {
                  if (e.target.value) {
                    addServiceLine(e.target.value);
                    e.target.value = "";
                  }
                }}
              >
                <option value="">Add a service line...</option>
                {Object.values(SERVICE_LINES)
                  .filter((sl) => !selectedServiceLines.includes(sl))
                  .map((sl) => (
                    <option key={sl} value={sl}>
                      {SERVICE_LINE_LABELS[sl as ServiceLine]}
                    </option>
                  ))}
              </select>
            </div>
            <p className="mt-2 text-sm text-slate-500">
              Order matters: first service line is highest priority
            </p>
          </div>

          <div>
            <label
              htmlFor="priority"
              className="block text-sm font-medium text-slate-700 mb-2"
            >
              Rule Priority
            </label>
            <input
              type="number"
              id="priority"
              name="priority"
              defaultValue={100}
              min={1}
              max={1000}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <p className="mt-1 text-sm text-slate-500">
              Lower numbers = higher priority. Default is 100.
            </p>
          </div>

          <div>
            <label
              htmlFor="description"
              className="block text-sm font-medium text-slate-700 mb-2"
            >
              Description (optional)
            </label>
            <textarea
              id="description"
              name="description"
              rows={2}
              placeholder="Notes about why this rule was created..."
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <div className="flex items-center gap-4 pt-4">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
            >
              <Save className="w-5 h-5" />
              {loading ? "Creating..." : "Create Rule"}
            </button>
            <Link
              href="/bucket-routing"
              className="px-6 py-2 text-slate-600 hover:text-slate-900"
            >
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}

