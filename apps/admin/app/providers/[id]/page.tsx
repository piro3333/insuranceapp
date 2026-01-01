"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Save, Trash2, Calendar, RefreshCw, Clock, MapPin, Video, Phone, ExternalLink } from "lucide-react";
import { PROVIDER_CREDENTIALS, SCHEDULING_PROVIDERS, BOOKING_MODES } from "@openscope/db/schema";

interface Provider {
  id: string;
  tenantId: string;
  destinationId: string;
  displayName: string;
  credentials: string | null;
  specialty: string | null;
  isActive: boolean;
  acceptsNewPatients: boolean;
  schedulingUrl: string | null;
  photoUrl: string | null;
  bio: string | null;
  // Scheduling integration fields
  schedulingProvider: string | null;
  schedulingResourceId: string | null;
  schedulingLocationId: string | null;
  // Booking handoff fields
  bookingMode: string | null;
  bookingUrl: string | null;
  bookingPhone: string | null;
  bookingPhoneDisplay: string | null;
}

interface Destination {
  id: string;
  name: string;
  serviceLine: string;
  defaultBookingPhone?: string;
  defaultBookingUrl?: string;
}

interface ResolvedBooking {
  booking_mode: string;
  booking_url?: string;
  booking_phone?: string;
  booking_phone_display?: string;
  booking_source: string;
  booking_message?: string;
}

interface Slot {
  slot_id?: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  timezone: string;
  booking_url?: string;
  location_name?: string;
  visit_type?: string;
  is_telehealth?: boolean;
}

interface AvailabilityResponse {
  provider_id: string;
  provider_name?: string;
  slots: Slot[];
  source: "live" | "cached" | "mock" | "none";
  message?: string;
  fetched_at: string;
  // Booking info
  booking_mode?: string;
  booking_url?: string;
  booking_phone?: string;
  booking_phone_display?: string;
  booking_source?: string;
}

export default function ProviderEditPage() {
  const router = useRouter();
  const params = useParams();
  const providerId = params.id as string;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [provider, setProvider] = useState<Provider | null>(null);
  const [destination, setDestination] = useState<Destination | null>(null);
  const [resolvedBooking, setResolvedBooking] = useState<ResolvedBooking | null>(null);

  // Availability preview state
  const [availability, setAvailability] = useState<AvailabilityResponse | null>(null);
  const [loadingAvailability, setLoadingAvailability] = useState(false);

  useEffect(() => {
    fetch(`/api/providers/${providerId}?include_booking=true`)
      .then((res) => res.json())
      .then((data) => {
        if (data.error) throw new Error(data.error);
        setProvider(data.provider);
        setDestination(data.destination);
        setResolvedBooking(data.resolved_booking);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [providerId]);

  async function fetchAvailability() {
    setLoadingAvailability(true);
    try {
      const res = await fetch(`/api/providers/${providerId}/availability?limit=10`);
      const data = await res.json();
      setAvailability(data);
    } catch (err: any) {
      console.error("Failed to fetch availability:", err);
    } finally {
      setLoadingAvailability(false);
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    const data = {
      display_name: formData.get("display_name") as string,
      credentials: formData.get("credentials") as string || null,
      specialty: formData.get("specialty") as string || null,
      is_active: formData.get("is_active") === "on",
      accepts_new_patients: formData.get("accepts_new_patients") === "on",
      scheduling_url: formData.get("scheduling_url") as string || null,
      bio: formData.get("bio") as string || null,
      // Scheduling integration
      scheduling_provider: formData.get("scheduling_provider") as string || null,
      scheduling_resource_id: formData.get("scheduling_resource_id") as string || null,
      scheduling_location_id: formData.get("scheduling_location_id") as string || null,
      // Booking handoff
      booking_mode: formData.get("booking_mode") as string || "phone",
      booking_url: formData.get("booking_url") as string || null,
      booking_phone: formData.get("booking_phone") as string || null,
      booking_phone_display: formData.get("booking_phone_display") as string || null,
    };

    try {
      const res = await fetch(`/api/providers/${providerId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.error || "Failed to update provider");
      }

      router.push("/providers");
      router.refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!confirm("Are you sure you want to delete this provider?")) return;

    try {
      const res = await fetch(`/api/providers/${providerId}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.error || "Failed to delete provider");
      }

      router.push("/providers");
      router.refresh();
    } catch (err: any) {
      setError(err.message);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-slate-500">Loading...</div>
      </div>
    );
  }

  if (!provider) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6">
        <h2 className="text-lg font-medium text-red-700">Provider not found</h2>
        <Link href="/providers" className="text-blue-600 hover:underline mt-2 block">
          Back to Providers
        </Link>
      </div>
    );
  }

  const hasSchedulingConfig = provider.schedulingResourceId && provider.schedulingProvider;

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
        <h1 className="text-3xl font-bold text-slate-900">Edit Provider</h1>
        <p className="text-slate-600 mt-1">{provider.displayName}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Form */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
            <form onSubmit={handleSubmit} className="space-y-6">
              {error && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
                  {error}
                </div>
              )}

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
                  defaultValue={provider.displayName}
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
                    defaultValue={provider.credentials ?? ""}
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
                    defaultValue={provider.specialty ?? ""}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="scheduling_url"
                  className="block text-sm font-medium text-slate-700 mb-2"
                >
                  Scheduling URL
                </label>
                <input
                  type="url"
                  id="scheduling_url"
                  name="scheduling_url"
                  defaultValue={provider.schedulingUrl ?? ""}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <div>
                <label
                  htmlFor="bio"
                  className="block text-sm font-medium text-slate-700 mb-2"
                >
                  Bio
                </label>
                <textarea
                  id="bio"
                  name="bio"
                  rows={3}
                  defaultValue={provider.bio ?? ""}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              {/* Scheduling Integration Section */}
              <div className="border-t border-slate-200 pt-6">
                <h3 className="text-lg font-medium text-slate-900 mb-4">
                  Scheduling Integration
                </h3>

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
                      defaultValue={provider.schedulingProvider ?? ""}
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
                      defaultValue={provider.schedulingResourceId ?? ""}
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                </div>

                <div className="mt-4">
                  <label
                    htmlFor="scheduling_location_id"
                    className="block text-sm font-medium text-slate-700 mb-2"
                  >
                    Location ID (optional)
                  </label>
                  <input
                    type="text"
                    id="scheduling_location_id"
                    name="scheduling_location_id"
                    defaultValue={provider.schedulingLocationId ?? ""}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>

              {/* Booking Handoff Section */}
              <div className="border-t border-slate-200 pt-6">
                <h3 className="text-lg font-medium text-slate-900 mb-4">
                  Booking Handoff
                </h3>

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
                    defaultValue={provider.bookingMode ?? "phone"}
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
                    defaultValue={provider.bookingUrl ?? ""}
                    placeholder="https://schedule.example.com/dr-smith"
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  {destination?.defaultBookingUrl && (
                    <p className="mt-1 text-xs text-slate-500">
                      Destination default: {destination.defaultBookingUrl}
                    </p>
                  )}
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
                      defaultValue={provider.bookingPhone ?? ""}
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
                      defaultValue={provider.bookingPhoneDisplay ?? ""}
                      placeholder="(555) 123-4567"
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                </div>
                {destination?.defaultBookingPhone && (
                  <p className="mt-2 text-xs text-slate-500">
                    Destination default: {destination.defaultBookingPhone}
                  </p>
                )}
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    id="is_active"
                    name="is_active"
                    defaultChecked={provider.isActive}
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
                    defaultChecked={provider.acceptsNewPatients}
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

              <div className="flex items-center justify-between pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={handleDelete}
                  className="inline-flex items-center gap-2 px-4 py-2 text-red-600 hover:text-red-800 font-medium"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete
                </button>

                <div className="flex items-center gap-4">
                  <Link
                    href="/providers"
                    className="px-6 py-2 text-slate-600 hover:text-slate-900"
                  >
                    Cancel
                  </Link>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
                  >
                    <Save className="w-5 h-5" />
                    {saving ? "Saving..." : "Save"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Booking CTA Preview */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
            <h3 className="text-lg font-medium text-slate-900 mb-4 flex items-center gap-2">
              {resolvedBooking?.booking_mode === "online" ? (
                <ExternalLink className="w-5 h-5 text-green-600" />
              ) : (
                <Phone className="w-5 h-5 text-blue-600" />
              )}
              Booking CTA Preview
            </h3>

            {resolvedBooking ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                    resolvedBooking.booking_mode === "online"
                      ? "bg-green-100 text-green-700"
                      : resolvedBooking.booking_mode === "phone"
                      ? "bg-blue-100 text-blue-700"
                      : "bg-slate-100 text-slate-600"
                  }`}>
                    {resolvedBooking.booking_mode === "online" ? "Online Booking" : 
                     resolvedBooking.booking_mode === "phone" ? "Phone Only" : "None"}
                  </span>
                  <span className="text-xs text-slate-500">
                    via {resolvedBooking.booking_source}
                  </span>
                </div>

                {resolvedBooking.booking_mode === "online" && resolvedBooking.booking_url ? (
                  <a
                    href={resolvedBooking.booking_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 w-full py-3 px-4 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium"
                  >
                    <ExternalLink className="w-4 h-4" />
                    Book Online
                  </a>
                ) : resolvedBooking.booking_mode === "phone" && resolvedBooking.booking_phone ? (
                  <a
                    href={`tel:${resolvedBooking.booking_phone}`}
                    className="flex items-center justify-center gap-2 w-full py-3 px-4 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
                  >
                    <Phone className="w-4 h-4" />
                    Call {resolvedBooking.booking_phone_display ?? resolvedBooking.booking_phone}
                  </a>
                ) : (
                  <div className="p-3 bg-slate-50 rounded-lg text-sm text-slate-600">
                    {resolvedBooking.booking_message ?? "Booking not available"}
                  </div>
                )}

                {resolvedBooking.booking_url && (
                  <p className="text-xs text-slate-500 break-all">
                    URL: {resolvedBooking.booking_url}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-sm text-slate-500">
                Loading booking info...
              </p>
            )}
          </div>

          {/* Availability Preview */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-medium text-slate-900 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-blue-600" />
                Availability Preview
              </h3>
              <button
                onClick={fetchAvailability}
                disabled={loadingAvailability}
                className="p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors disabled:opacity-50"
                title="Refresh availability"
              >
                <RefreshCw className={`w-4 h-4 ${loadingAvailability ? "animate-spin" : ""}`} />
              </button>
            </div>

            {!hasSchedulingConfig && (
              <div className="text-sm text-slate-500 bg-slate-50 rounded-lg p-4">
                <p className="font-medium text-slate-700 mb-1">Not configured</p>
                <p>Set a scheduling system and resource ID to enable availability preview.</p>
              </div>
            )}

            {hasSchedulingConfig && !availability && !loadingAvailability && (
              <button
                onClick={fetchAvailability}
                className="w-full py-3 px-4 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition-colors text-sm font-medium"
              >
                Fetch next 7 days
              </button>
            )}

            {loadingAvailability && (
              <div className="flex items-center justify-center py-8">
                <RefreshCw className="w-6 h-6 text-blue-600 animate-spin" />
              </div>
            )}

            {availability && !loadingAvailability && (
              <div className="space-y-4">
                {/* Source badge */}
                <div className="flex items-center gap-2 text-xs">
                  <span className={`px-2 py-1 rounded-full ${
                    availability.source === "mock" 
                      ? "bg-amber-100 text-amber-700" 
                      : availability.source === "live"
                        ? "bg-green-100 text-green-700"
                        : "bg-slate-100 text-slate-600"
                  }`}>
                    {availability.source === "mock" ? "Demo Data" : availability.source}
                  </span>
                  <span className="text-slate-400">
                    {availability.slots.length} slots
                  </span>
                </div>

                {availability.message && (
                  <p className="text-sm text-slate-500">{availability.message}</p>
                )}

                {availability.slots.length === 0 ? (
                  <p className="text-sm text-slate-500">No availability found.</p>
                ) : (
                  <div className="space-y-2 max-h-96 overflow-y-auto">
                    {availability.slots.map((slot, idx) => (
                      <div
                        key={slot.slot_id ?? idx}
                        className="p-3 bg-slate-50 rounded-lg border border-slate-100"
                      >
                        <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                          <Clock className="w-4 h-4 text-slate-400" />
                          {formatSlotTime(slot.start_time)}
                          {slot.is_telehealth && (
                            <Video className="w-4 h-4 text-blue-500" title="Telehealth" />
                          )}
                        </div>
                        <div className="flex items-center gap-2 mt-1 text-xs text-slate-500">
                          <span>{slot.duration_minutes} min</span>
                          {slot.visit_type && (
                            <>
                              <span>•</span>
                              <span>{slot.visit_type}</span>
                            </>
                          )}
                        </div>
                        {slot.location_name && (
                          <div className="flex items-center gap-1 mt-1 text-xs text-slate-400">
                            <MapPin className="w-3 h-3" />
                            {slot.location_name}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function formatSlotTime(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}
