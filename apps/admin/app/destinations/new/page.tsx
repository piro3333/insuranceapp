"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Save } from "lucide-react";
import { SERVICE_LINES, SERVICE_LINE_LABELS, type ServiceLine } from "@openscope/taxonomy";

interface Tenant {
  id: string;
  name: string;
  slug: string;
}

export default function NewDestinationPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tenants, setTenants] = useState<Tenant[]>([]);

  useEffect(() => {
    fetch("/api/tenants")
      .then((res) => res.json())
      .then((data) => setTenants(data.tenants ?? []))
      .catch((err) => console.error("Failed to load tenants:", err));
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    const data = {
      tenant_id: formData.get("tenant_id") as string,
      name: formData.get("name") as string,
      service_line: formData.get("service_line") as string,
      phone: formData.get("phone") as string || undefined,
      address_line1: formData.get("address_line1") as string || undefined,
      city: formData.get("city") as string || undefined,
      state: formData.get("state") as string || undefined,
      zip: formData.get("zip") as string || undefined,
      scheduling_url: formData.get("scheduling_url") as string || undefined,
      requires_provider_selection: formData.get("requires_provider_selection") === "on",
      // Booking defaults
      default_booking_phone: formData.get("default_booking_phone") as string || undefined,
      default_booking_phone_display: formData.get("default_booking_phone_display") as string || undefined,
      default_booking_url: formData.get("default_booking_url") as string || undefined,
    };

    try {
      const res = await fetch("/api/destinations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.error || "Failed to create destination");
      }

      router.push("/destinations");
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
          href="/destinations"
          className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900 mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Destinations
        </Link>
        <h1 className="text-3xl font-bold text-slate-900">New Destination</h1>
        <p className="text-slate-600 mt-1">
          Add a partner care location for routing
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
              htmlFor="name"
              className="block text-sm font-medium text-slate-700 mb-2"
            >
              Destination Name *
            </label>
            <input
              type="text"
              id="name"
              name="name"
              required
              placeholder="ACME Urgent Care - Downtown"
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <div>
            <label
              htmlFor="service_line"
              className="block text-sm font-medium text-slate-700 mb-2"
            >
              Service Line *
            </label>
            <select
              id="service_line"
              name="service_line"
              required
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              {Object.values(SERVICE_LINES).map((sl) => (
                <option key={sl} value={sl}>
                  {SERVICE_LINE_LABELS[sl as ServiceLine]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="phone"
              className="block text-sm font-medium text-slate-700 mb-2"
            >
              Phone Number
            </label>
            <input
              type="tel"
              id="phone"
              name="phone"
              placeholder="+1-555-0100"
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label
                htmlFor="address_line1"
                className="block text-sm font-medium text-slate-700 mb-2"
              >
                Street Address
              </label>
              <input
                type="text"
                id="address_line1"
                name="address_line1"
                placeholder="123 Main St"
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div>
              <label
                htmlFor="city"
                className="block text-sm font-medium text-slate-700 mb-2"
              >
                City
              </label>
              <input
                type="text"
                id="city"
                name="city"
                placeholder="New York"
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="state"
                  className="block text-sm font-medium text-slate-700 mb-2"
                >
                  State
                </label>
                <input
                  type="text"
                  id="state"
                  name="state"
                  maxLength={2}
                  placeholder="NY"
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div>
                <label
                  htmlFor="zip"
                  className="block text-sm font-medium text-slate-700 mb-2"
                >
                  ZIP
                </label>
                <input
                  type="text"
                  id="zip"
                  name="zip"
                  maxLength={5}
                  placeholder="10001"
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="scheduling_url"
              className="block text-sm font-medium text-slate-700 mb-2"
            >
              Scheduling URL (for SMS handoff)
            </label>
            <input
              type="url"
              id="scheduling_url"
              name="scheduling_url"
              placeholder="https://schedule.acme-health.com"
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                id="requires_provider_selection"
                name="requires_provider_selection"
                className="w-4 h-4 mt-1 text-purple-600 border-slate-300 rounded focus:ring-purple-500"
              />
              <div>
                <label
                  htmlFor="requires_provider_selection"
                  className="block text-sm font-medium text-slate-700"
                >
                  Requires provider selection
                </label>
                <p className="text-xs text-slate-500 mt-1">
                  Enable for appointment-based destinations (PCP, Specialty).
                  When enabled, users will see a list of providers to choose from.
                  Leave unchecked for facility-only destinations (UC, ER, Access Center).
                </p>
              </div>
            </div>
          </div>

          {/* Booking Defaults Section */}
          <div className="border-t border-slate-200 pt-6">
            <h3 className="text-lg font-medium text-slate-900 mb-4">
              Booking Defaults
            </h3>
            <p className="text-sm text-slate-500 mb-4">
              Default booking info for providers at this destination.
              Providers inherit these values unless they have their own.
            </p>

            <div>
              <label
                htmlFor="default_booking_url"
                className="block text-sm font-medium text-slate-700 mb-2"
              >
                Default Booking URL
              </label>
              <input
                type="url"
                id="default_booking_url"
                name="default_booking_url"
                placeholder="https://schedule.clinic.com"
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div className="grid grid-cols-2 gap-4 mt-4">
              <div>
                <label
                  htmlFor="default_booking_phone"
                  className="block text-sm font-medium text-slate-700 mb-2"
                >
                  Default Booking Phone
                </label>
                <input
                  type="tel"
                  id="default_booking_phone"
                  name="default_booking_phone"
                  placeholder="5551234567"
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div>
                <label
                  htmlFor="default_booking_phone_display"
                  className="block text-sm font-medium text-slate-700 mb-2"
                >
                  Display Format
                </label>
                <input
                  type="text"
                  id="default_booking_phone_display"
                  name="default_booking_phone_display"
                  placeholder="(555) 123-4567"
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 pt-4">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
            >
              <Save className="w-5 h-5" />
              {loading ? "Creating..." : "Create Destination"}
            </button>
            <Link
              href="/destinations"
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

