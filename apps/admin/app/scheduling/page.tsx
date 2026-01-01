"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Calendar,
  Settings,
  CheckCircle,
  XCircle,
  Plus,
  Edit2,
  Clock,
  Globe,
  Shield,
} from "lucide-react";
import {
  SCHEDULING_INTEGRATION_PROVIDERS,
  SCHEDULING_AUTH_METHODS,
} from "@openscope/db/schema";

interface SchedulingConfig {
  id: string;
  tenantId: string;
  isEnabled: boolean;
  provider: string;
  baseUrl: string | null;
  authMethod: string | null;
  authSecretRef: string | null;
  clientId: string | null;
  defaultTimezone: string | null;
  lookAheadDays: string | null;
  tenant: {
    id: string;
    name: string;
    slug: string;
  };
}

interface Tenant {
  id: string;
  name: string;
  slug: string;
}

export default function SchedulingConfigPage() {
  const router = useRouter();
  const [configs, setConfigs] = useState<SchedulingConfig[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNewForm, setShowNewForm] = useState(false);
  const [selectedConfig, setSelectedConfig] = useState<SchedulingConfig | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/scheduling-config").then((r) => r.json()),
      fetch("/api/tenants").then((r) => r.json()),
    ])
      .then(([configData, tenantData]) => {
        setConfigs(configData.configs ?? []);
        setTenants(tenantData.tenants ?? []);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  // Find tenants without scheduling config
  const tenantsWithoutConfig = tenants.filter(
    (t) => !configs.some((c) => c.tenantId === t.id)
  );

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    const data = {
      tenant_id: formData.get("tenant_id") as string,
      is_enabled: formData.get("is_enabled") === "on",
      provider: formData.get("provider") as string,
      base_url: formData.get("base_url") as string || null,
      auth_method: formData.get("auth_method") as string || null,
      auth_secret_ref: formData.get("auth_secret_ref") as string || null,
      client_id: formData.get("client_id") as string || null,
      default_timezone: formData.get("default_timezone") as string,
      look_ahead_days: formData.get("look_ahead_days") as string,
    };

    try {
      const res = await fetch("/api/scheduling-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.error || "Failed to create config");
      }

      router.refresh();
      window.location.reload();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedConfig) return;

    setSaving(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    const data = {
      is_enabled: formData.get("is_enabled") === "on",
      provider: formData.get("provider") as string,
      base_url: formData.get("base_url") as string || null,
      auth_method: formData.get("auth_method") as string || null,
      auth_secret_ref: formData.get("auth_secret_ref") as string || null,
      client_id: formData.get("client_id") as string || null,
      default_timezone: formData.get("default_timezone") as string,
      look_ahead_days: formData.get("look_ahead_days") as string,
    };

    try {
      const res = await fetch(`/api/scheduling-config/${selectedConfig.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.error || "Failed to update config");
      }

      router.refresh();
      window.location.reload();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-slate-500">Loading...</div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Scheduling Integrations</h1>
          <p className="text-slate-600 mt-1">
            Configure read-only scheduling integrations for each tenant
          </p>
        </div>
        {tenantsWithoutConfig.length > 0 && (
          <button
            onClick={() => {
              setShowNewForm(true);
              setSelectedConfig(null);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-5 h-5" />
            Add Integration
          </button>
        )}
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          {error}
        </div>
      )}

      {/* Info Banner */}
      <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <div className="flex items-start gap-3">
          <Calendar className="w-5 h-5 text-blue-600 mt-0.5" />
          <div>
            <h3 className="font-medium text-blue-900">Read-Only Scheduling</h3>
            <p className="text-sm text-blue-700 mt-1">
              Scheduling integrations allow OpenScope to display available appointment times from
              partner scheduling systems. All integrations are read-only – no booking functionality.
              Auth secrets are stored in Azure KeyVault, not in the database.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Existing Configs */}
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-slate-800">Configured Tenants</h2>

          {configs.length === 0 ? (
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-8 text-center">
              <Calendar className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500">No scheduling integrations configured yet.</p>
            </div>
          ) : (
            configs.map((config) => (
              <div
                key={config.id}
                className={`bg-white rounded-xl shadow-sm border p-4 cursor-pointer transition-all ${
                  selectedConfig?.id === config.id
                    ? "border-blue-400 ring-2 ring-blue-100"
                    : "border-slate-200 hover:border-slate-300"
                }`}
                onClick={() => {
                  setSelectedConfig(config);
                  setShowNewForm(false);
                }}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    {config.isEnabled ? (
                      <CheckCircle className="w-5 h-5 text-green-500" />
                    ) : (
                      <XCircle className="w-5 h-5 text-slate-400" />
                    )}
                    <div>
                      <h3 className="font-medium text-slate-900">{config.tenant.name}</h3>
                      <p className="text-sm text-slate-500">{config.tenant.slug}</p>
                    </div>
                  </div>
                  <span
                    className={`text-xs font-medium px-2 py-1 rounded-full ${
                      config.provider === "mock"
                        ? "bg-amber-100 text-amber-700"
                        : config.provider === "none"
                        ? "bg-slate-100 text-slate-600"
                        : "bg-blue-100 text-blue-700"
                    }`}
                  >
                    {config.provider}
                  </span>
                </div>

                <div className="mt-3 flex items-center gap-4 text-xs text-slate-500">
                  <span className="flex items-center gap-1">
                    <Globe className="w-3 h-3" />
                    {config.defaultTimezone ?? "America/New_York"}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {config.lookAheadDays ?? 14} days
                  </span>
                  {config.authMethod && config.authMethod !== "none" && (
                    <span className="flex items-center gap-1">
                      <Shield className="w-3 h-3" />
                      {config.authMethod}
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Edit/Create Form */}
        <div>
          {(showNewForm || selectedConfig) && (
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
              <h2 className="text-lg font-semibold text-slate-800 mb-4 flex items-center gap-2">
                {showNewForm ? (
                  <>
                    <Plus className="w-5 h-5" />
                    New Integration
                  </>
                ) : (
                  <>
                    <Edit2 className="w-5 h-5" />
                    Edit: {selectedConfig?.tenant.name}
                  </>
                )}
              </h2>

              <form
                onSubmit={showNewForm ? handleCreate : handleUpdate}
                className="space-y-4"
              >
                {showNewForm && (
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Tenant
                    </label>
                    <select
                      name="tenant_id"
                      required
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">Select tenant...</option>
                      {tenantsWithoutConfig.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({t.slug})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    id="is_enabled"
                    name="is_enabled"
                    defaultChecked={selectedConfig?.isEnabled ?? false}
                    className="w-4 h-4 text-blue-600 border-slate-300 rounded"
                  />
                  <label htmlFor="is_enabled" className="text-sm text-slate-700">
                    Integration enabled
                  </label>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Scheduling Provider
                  </label>
                  <select
                    name="provider"
                    defaultValue={selectedConfig?.provider ?? "mock"}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg"
                  >
                    {Object.entries(SCHEDULING_INTEGRATION_PROVIDERS).map(([key, value]) => (
                      <option key={value} value={value}>
                        {key.charAt(0) + key.slice(1).toLowerCase()}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-xs text-slate-500">
                    Use "Mock" for development/testing with fake data
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Base URL (optional)
                  </label>
                  <input
                    type="url"
                    name="base_url"
                    defaultValue={selectedConfig?.baseUrl ?? ""}
                    placeholder="https://api.scheduling-system.com"
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Auth Method
                    </label>
                    <select
                      name="auth_method"
                      defaultValue={selectedConfig?.authMethod ?? "none"}
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg"
                    >
                      {Object.entries(SCHEDULING_AUTH_METHODS).map(([key, value]) => (
                        <option key={value} value={value}>
                          {key.replace(/_/g, " ")}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Client ID
                    </label>
                    <input
                      type="text"
                      name="client_id"
                      defaultValue={selectedConfig?.clientId ?? ""}
                      placeholder="client-id-xxx"
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Auth Secret Reference (KeyVault)
                  </label>
                  <input
                    type="text"
                    name="auth_secret_ref"
                    defaultValue={selectedConfig?.authSecretRef ?? ""}
                    placeholder="TENANT_SCHEDULING_SECRET"
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg"
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    Environment variable name or KeyVault secret name (not the actual secret)
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Default Timezone
                    </label>
                    <input
                      type="text"
                      name="default_timezone"
                      defaultValue={selectedConfig?.defaultTimezone ?? "America/New_York"}
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Look-ahead Days
                    </label>
                    <input
                      type="number"
                      name="look_ahead_days"
                      min="1"
                      max="90"
                      defaultValue={selectedConfig?.lookAheadDays ?? "14"}
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-4 pt-4">
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
                  >
                    {saving ? "Saving..." : showNewForm ? "Create" : "Save Changes"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewForm(false);
                      setSelectedConfig(null);
                    }}
                    className="px-6 py-2 text-slate-600 hover:text-slate-900"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          {!showNewForm && !selectedConfig && configs.length > 0 && (
            <div className="bg-slate-50 rounded-xl border border-slate-200 p-8 text-center">
              <Settings className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500">Select a configuration to edit</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

