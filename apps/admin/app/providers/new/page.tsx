"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Save } from "lucide-react";
import { PROVIDER_CREDENTIALS, SCHEDULING_PROVIDERS, BOOKING_MODES } from "@openscope/db/schema";

interface Destination {
  id: string;
  name: string;
  serviceLine: string;
  requiresProviderSelection: boolean;
  tenantId: string;
}

interface Tenant {
  id: string;
  name: string;
  slug: string;
}

export default function NewProviderPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [selectedTenant, setSelectedTenant] = useState<string>("");
  const [filteredDestinations, setFilteredDestinations] = useState<Destination[]>([]);

  useEffect(() => {
    Promise.all([
      fetch("/api/tenants").then((r) => r.json()),
      fetch("/api/destinations").then((r) => r.json()),
    ]).then(([tenantsData, destsData]) => {
      setTenants(tenantsData.tenants ?? []);
      setDestinations(destsData.destinations ?? []);
    });
  }, []);

  useEffect(() => {
    if (selectedTenant) {
      // Filter to destinations that belong to tenant AND require provider selection
      setFilteredDestinations(
        destinations.filter(
          (d) => d.tenantId === selectedTenant && d.requiresProviderSelection
        )
      );
    } else {
      setFilteredDestinations([]);
    }
  }, [selectedTenant, destinations]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    const data = {
      tenant_id: formData.get("tenant_id") as string,
      destination_id: formData.get("destination_id") as string,
      display_name: formData.get("display_name") as string,
      credentials: formData.get("credentials") as string || undefined,
      specialty: formData.get("specialty") as string || undefined,
      is_active: formData.get("is_active") === "on",
      accepts_new_patients: formData.get("accepts_new_patients") === "on",
      scheduling_url: formData.get("scheduling_url") as string || undefined,
      bio: formData.get("bio") as string || undefined,
      // Scheduling integration fields
      scheduling_provider: formData.get("scheduling_provider") as string || undefined,
      scheduling_resource_id: formData.get("scheduling_resource_id") as string || undefined,
      scheduling_location_id: formData.get("scheduling_location_id") as string || undefined,
      // Booking handoff fields
      booking_mode: formData.get("booking_mode") as string || "phone",
      booking_url: formData.get("booking_url") as string || undefined,
      booking_phone: formData.get("booking_phone") as string || undefined,
      booking_phone_display: formData.get("booking_phone_display") as string || undefined,
    };

    try {
      const res = await fetch("/api/providers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.error || "Failed to create provider");
      }

      router.push("/providers");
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
          href="/providers"
          className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900 mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Providers
        </Link>
        <h1 className="text-3xl font-bold text-slate-900">New Provider</h1>
        <p className="text-slate-600 mt-1">
          Add a healthcare provider to an appointment-based destination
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
              value={selectedTenant}
              onChange={(e) => setSelectedTenant(e.target.value)}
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
              htmlFor="destination_id"
              className="block text-sm font-medium text-slate-700 mb-2"
            >
              Destination *
            </label>
            <select
              id="destination_id"
              name="destination_id"
              required
              disabled={!selectedTenant}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-slate-100"
            >
              <option value="">
                {selectedTenant
                  ? filteredDestinations.length === 0
                    ? "No appointment-based destinations"
                    : "Select a destination..."
                  : "Select a tenant first..."}
              </option>
              {filteredDestinations.map((dest) => (
                <option key={dest.id} value={dest.id}>
                  {dest.name} ({dest.serviceLine})
                </option>
              ))}
            </select>
            {selectedTenant && filteredDestinations.length === 0 && (
              <p className="mt-1 text-sm text-amber-600">
                No destinations with requires_provider_selection=true found.
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="display_name"
              className="block text-sm font-medium text-slate-700 mb-2"
            >
              Display Name *
            </label>
            <input
              type="text"
              id="display_name"
              name="display_name"
              required
              placeholder="Dr. Jane Smith"
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="credentials"
                className="block text-sm font-medium text-slate-700 mb-2"
              >
                Credentials
              </label>
              <select
                id="credentials"
                name="credentials"
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">Select...</option>
                {Object.values(PROVIDER_CREDENTIALS).map((cred) => (
                  <option key={cred} value={cred}>
                    {cred}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="specialty"
                className="block text-sm font-medium text-slate-700 mb-2"
              >
                Specialty
              </label>
              <input
                type="text"
                id="specialty"
                name="specialty"
                placeholder="Family Medicine"
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="scheduling_url"
              className="block text-sm font-medium text-slate-700 mb-2"
            >
              Scheduling URL (optional, overrides destination URL)
            </label>
            <input
              type="url"
              id="scheduling_url"
              name="scheduling_url"
              placeholder="https://schedule.example.com/dr-smith"
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <div>
            <label
              htmlFor="bio"
              className="block text-sm font-medium text-slate-700 mb-2"
            >
              Bio (optional)
            </label>
            <textarea
              id="bio"
              name="bio"
              rows={3}
              placeholder="Brief description of the provider..."
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          {/* Scheduling Integration Section */}
          <div className="border-t border-slate-200 pt-6 mt-6">
            <h3 className="text-lg font-medium text-slate-900 mb-4">
              Scheduling Integration (Optional)
            </h3>
            <p className="text-sm text-slate-500 mb-4">
              Configure to show real-time availability from the partner scheduling system.
            </p>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="scheduling_provider"
                  className="block text-sm font-medium text-slate-700 mb-2"
                >
                  Scheduling System
                </label>
                <select
                  id="scheduling_provider"
                  name="scheduling_provider"
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="">None</option>
                  {Object.entries(SCHEDULING_PROVIDERS).map(([key, value]) => (
                    <option key={value} value={value}>
                      {key.charAt(0) + key.slice(1).toLowerCase()}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="scheduling_resource_id"
                  className="block text-sm font-medium text-slate-700 mb-2"
                >
                  Resource ID
                </label>
                <input
                  type="text"
                  id="scheduling_resource_id"
                  name="scheduling_resource_id"
                  placeholder="Provider ID in scheduling system"
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>

            <div className="mt-4">
              <label
                htmlFor="scheduling_location_id"
                className="block text-sm font-medium text-slate-700 mb-2"
              >
                Location ID (optional, for multi-location providers)
              </label>
              <input
                type="text"
                id="scheduling_location_id"
                name="scheduling_location_id"
                placeholder="Location ID in scheduling system"
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          {/* Booking Handoff Section */}
          <div className="border-t border-slate-200 pt-6 mt-6">
            <h3 className="text-lg font-medium text-slate-900 mb-4">
              Booking Handoff
            </h3>
            <p className="text-sm text-slate-500 mb-4">
              Configure how patients book appointments with this provider.
            </p>

            <div>
              <label
                htmlFor="booking_mode"
                className="block text-sm font-medium text-slate-700 mb-2"
              >
                Booking Mode
              </label>
              <select
                id="booking_mode"
                name="booking_mode"
                defaultValue="phone"
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                {Object.entries(BOOKING_MODES).map(([key, value]) => (
                  <option key={value} value={value}>
                    {key === "ONLINE" ? "Online Scheduling" : key === "PHONE" ? "Phone Only" : "None"}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-4">
              <label
                htmlFor="booking_url"
                className="block text-sm font-medium text-slate-700 mb-2"
              >
                Booking URL (for online mode)
              </label>
              <input
                type="url"
                id="booking_url"
                name="booking_url"
                placeholder="https://schedule.example.com/dr-smith"
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <p className="mt-1 text-xs text-slate-500">
                Leave blank to inherit from destination or use adapter-generated URL
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4 mt-4">
              <div>
                <label
                  htmlFor="booking_phone"
                  className="block text-sm font-medium text-slate-700 mb-2"
                >
                  Booking Phone
                </label>
                <input
                  type="tel"
                  id="booking_phone"
                  name="booking_phone"
                  placeholder="5551234567"
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div>
                <label
                  htmlFor="booking_phone_display"
                  className="block text-sm font-medium text-slate-700 mb-2"
                >
                  Display Format
                </label>
                <input
                  type="text"
                  id="booking_phone_display"
                  name="booking_phone_display"
                  placeholder="(555) 123-4567"
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Leave blank to inherit from destination default
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id="is_active"
                name="is_active"
                defaultChecked
                className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
              />
              <label htmlFor="is_active" className="text-sm text-slate-700">
                Provider is active
              </label>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id="accepts_new_patients"
                name="accepts_new_patients"
                defaultChecked
                className="w-4 h-4 text-green-600 border-slate-300 rounded focus:ring-green-500"
              />
              <label
                htmlFor="accepts_new_patients"
                className="text-sm text-slate-700"
              >
                Accepting new patients
              </label>
            </div>
          </div>

          <div className="flex items-center gap-4 pt-4">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
            >
              <Save className="w-5 h-5" />
              {loading ? "Creating..." : "Create Provider"}
            </button>
            <Link
              href="/providers"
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

