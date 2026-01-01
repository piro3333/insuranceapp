/**
 * Mock Scheduling Adapter
 *
 * Generates deterministic fake availability for development and testing.
 * Uses provider ID as seed for consistent results.
 */

import type {
  SchedulingAdapter,
  SchedulingAdapterConfig,
  ProviderSchedulingInfo,
  AvailabilityRequest,
  AppointmentSlot,
} from "../types";

export class MockSchedulingAdapter implements SchedulingAdapter {
  readonly name = "mock";

  async getAvailability(
    provider: ProviderSchedulingInfo,
    request: Omit<AvailabilityRequest, "providerId" | "tenantId">,
    config: SchedulingAdapterConfig
  ): Promise<AppointmentSlot[]> {
    const slots: AppointmentSlot[] = [];
    const timezone = request.timezone ?? config.defaultTimezone;

    // Parse date range
    const startDate = new Date(request.startDate);
    const endDate = new Date(request.endDate);

    // Use provider ID to seed "randomness" for deterministic results
    const seed = hashCode(provider.providerId);

    // Generate slots for each day
    const currentDate = new Date(startDate);
    while (currentDate <= endDate) {
      const dayOfWeek = currentDate.getDay();

      // Skip weekends for most providers
      if (dayOfWeek !== 0 && dayOfWeek !== 6) {
        const slotsForDay = generateDaySlots(currentDate, provider, seed, timezone);
        slots.push(...slotsForDay);
      }

      currentDate.setDate(currentDate.getDate() + 1);
    }

    // Apply limit
    const limit = request.limit ?? 20;
    return slots.slice(0, limit);
  }

  async healthCheck(): Promise<boolean> {
    return true; // Mock is always healthy
  }
}

/**
 * Generate slots for a single day
 */
function generateDaySlots(
  date: Date,
  provider: ProviderSchedulingInfo,
  seed: number,
  timezone: string
): AppointmentSlot[] {
  const slots: AppointmentSlot[] = [];
  const dateStr = date.toISOString().split("T")[0];

  // Determine availability pattern based on provider seed
  const pattern = getAvailabilityPattern(seed, date.getDay());

  for (const timeSlot of pattern) {
    const startTime = `${dateStr}T${timeSlot.start}:00`;
    const endTime = `${dateStr}T${timeSlot.end}:00`;

    slots.push({
      slotId: `mock_${provider.providerId}_${dateStr}_${timeSlot.start}`,
      startTime,
      endTime,
      durationMinutes: timeSlot.duration,
      timezone,
      visitType: timeSlot.visitType,
      isTelehealth: timeSlot.isTelehealth,
      locationName: provider.schedulingLocationId
        ? getLocationName(provider.schedulingLocationId)
        : "Main Office - Charleston",
      bookingUrl: `https://schedule.wvhealth.org/book?provider=${provider.schedulingResourceId}&slot=${dateStr}_${timeSlot.start}`,
    });
  }

  return slots;
}

/**
 * Get availability pattern for a day
 * Uses seed to create deterministic but varied patterns
 */
function getAvailabilityPattern(
  seed: number,
  dayOfWeek: number
): Array<{
  start: string;
  end: string;
  duration: number;
  visitType: string;
  isTelehealth: boolean;
}> {
  const patterns = [
    // Morning heavy pattern
    [
      { start: "09:00", end: "09:30", duration: 30, visitType: "New Patient", isTelehealth: false },
      { start: "09:30", end: "10:00", duration: 30, visitType: "Follow-up", isTelehealth: false },
      { start: "10:00", end: "10:30", duration: 30, visitType: "Follow-up", isTelehealth: false },
      { start: "11:00", end: "11:30", duration: 30, visitType: "Follow-up", isTelehealth: false },
      { start: "14:00", end: "14:30", duration: 30, visitType: "Telehealth", isTelehealth: true },
    ],
    // Afternoon heavy pattern
    [
      { start: "10:00", end: "10:30", duration: 30, visitType: "Follow-up", isTelehealth: false },
      { start: "13:00", end: "13:30", duration: 30, visitType: "New Patient", isTelehealth: false },
      { start: "14:00", end: "14:30", duration: 30, visitType: "Follow-up", isTelehealth: false },
      { start: "15:00", end: "15:30", duration: 30, visitType: "Follow-up", isTelehealth: false },
      { start: "16:00", end: "16:30", duration: 30, visitType: "Telehealth", isTelehealth: true },
    ],
    // Sparse pattern
    [
      { start: "09:00", end: "09:30", duration: 30, visitType: "New Patient", isTelehealth: false },
      { start: "14:00", end: "14:30", duration: 30, visitType: "Follow-up", isTelehealth: false },
    ],
    // Full day pattern
    [
      { start: "08:30", end: "09:00", duration: 30, visitType: "New Patient", isTelehealth: false },
      { start: "09:00", end: "09:30", duration: 30, visitType: "Follow-up", isTelehealth: false },
      { start: "09:30", end: "10:00", duration: 30, visitType: "Follow-up", isTelehealth: false },
      { start: "10:30", end: "11:00", duration: 30, visitType: "Follow-up", isTelehealth: false },
      { start: "11:00", end: "11:30", duration: 30, visitType: "Telehealth", isTelehealth: true },
      { start: "13:30", end: "14:00", duration: 30, visitType: "New Patient", isTelehealth: false },
      { start: "14:00", end: "14:30", duration: 30, visitType: "Follow-up", isTelehealth: false },
      { start: "15:00", end: "15:30", duration: 30, visitType: "Follow-up", isTelehealth: false },
      { start: "16:00", end: "16:30", duration: 30, visitType: "Telehealth", isTelehealth: true },
    ],
    // No availability (empty)
    [],
  ];

  // Use seed + dayOfWeek to select pattern
  const patternIndex = Math.abs(seed + dayOfWeek) % patterns.length;
  return patterns[patternIndex];
}

/**
 * Get WV-themed location name from ID
 */
function getLocationName(locationId: string): string {
  const locations: Record<string, string> = {
    "loc-1": "Charleston - Kanawha City",
    "loc-2": "Charleston - Downtown",
    "loc-3": "Huntington - Cabell",
    "loc-4": "Morgantown - University",
    "loc-5": "Parkersburg - Vienna",
    "loc-6": "Wheeling - Ohio County",
    "loc-7": "Beckley - Raleigh",
    "loc-8": "Martinsburg - Eastern Panhandle",
  };
  return locations[locationId] ?? `Clinic ${locationId}`;
}

/**
 * Simple hash function for deterministic seeding
 */
function hashCode(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  return hash;
}

/**
 * Create singleton instance
 */
export const mockSchedulingAdapter = new MockSchedulingAdapter();

