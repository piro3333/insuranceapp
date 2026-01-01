/**
 * Demo Provider Data
 *
 * Used when routing API is not available or for local development.
 * This matches the existing SAMPLE_PROVIDERS and DEMO_PROVIDER_PREVIEWS
 * format from the current UI.
 *
 * Uses West Virginia locations for demo purposes.
 */

import type { UIProviderPreview, UIProviderFull } from "./types";

/**
 * Demo providers for the chat preview format
 */
export const DEMO_PROVIDERS_PREVIEW: UIProviderPreview[] = [
  {
    name: "Dr. Rebecca Morrison",
    specialty: "Dermatologist",
    degree: "MD",
    rating: 5,
    reviewCount: 39,
    distance: "3 mi",
    nextAvailable: "Thu • 6 appointments",
    image: "/drbrody.png",
    inNetwork: true,
    acceptingNew: true,
    availability: [
      { day: "Wed", date: "Jan 8", available: false },
      { day: "Thu", date: "Jan 9", available: true, count: 6 },
      { day: "Fri", date: "Jan 10", available: false },
      { day: "Mon", date: "Jan 13", available: true, count: 4 },
      { day: "Tue", date: "Jan 14", available: true, count: 6 },
    ],
  },
  {
    name: "Dr. James Harmon",
    specialty: "Dermatologist",
    degree: "MD",
    rating: 4.9,
    reviewCount: 58,
    distance: "5 mi",
    nextAvailable: "Fri • 5 appointments",
    image: "/dralex.png",
    inNetwork: true,
    acceptingNew: true,
    availability: [
      { day: "Wed", date: "Jan 8", available: false },
      { day: "Thu", date: "Jan 9", available: false },
      { day: "Fri", date: "Jan 10", available: true, count: 5 },
      { day: "Mon", date: "Jan 13", available: true, count: 7 },
      { day: "Tue", date: "Jan 14", available: true, count: 3 },
    ],
  },
];

/**
 * Demo providers for the full listing format
 * Uses West Virginia addresses, phone numbers, and insurance plans
 */
export const DEMO_PROVIDERS: UIProviderFull[] = [
  {
    id: "demo-1",
    name: "Dr. Rebecca Morrison",
    credentials: "MD",
    type: "Primary Care Doctor",
    rating: 5.0,
    reviewCount: 39,
    distance: "3 mi",
    address: "501 Morris St, Ste 200, Charleston, WV 25301",
    insuranceAccepted: ["Highmark BCBS", "PEIA", "The Health Plan", "Aetna Better Health"],
    badges: ["Accepting new patients", "Highly recommended", "Excellent wait time"],
    expertise: ["chronic diabetes", "preventive care"],
    acceptingNew: true,
    photo: "/drbrody.png",
    schedulingUrl: "https://schedule.wvuhealth.com/dr-morrison",
    availability: {
      Mon: 4,
      Tue: 6,
      Thu: 6,
    },
  },
  {
    id: "demo-2",
    name: "Dr. James Harmon",
    credentials: "MD",
    type: "Primary Care Doctor",
    rating: 4.81,
    reviewCount: 58,
    distance: "5 mi",
    address: "3110 MacCorkle Ave SE, Ste 100, Charleston, WV 25304",
    insuranceAccepted: ["Highmark BCBS", "PEIA", "CareSource", "Humana Medicare"],
    badges: ["Accepting new patients", "Highly recommended", "Excellent wait time"],
    expertise: ["pneumonia and respiratory infections", "asthma management"],
    acceptingNew: true,
    photo: "/dralex.png",
    schedulingUrl: "https://schedule.camc.org/dr-harmon",
    availability: {
      Mon: 2,
      Tue: 5,
      Wed: 6,
      Thu: 9,
      Fri: 4,
    },
  },
  {
    id: "demo-3",
    name: "Dr. Patricia Wells",
    credentials: "DO",
    type: "Primary Care Doctor",
    rating: 4.95,
    reviewCount: 127,
    distance: "7 mi",
    address: "1 Medical Center Dr, Huntington, WV 25701",
    insuranceAccepted: ["Highmark BCBS", "PEIA", "UnitedHealthcare", "Aetna Better Health", "The Health Plan"],
    badges: ["Accepting new patients", "Top rated", "Same day appointments"],
    expertise: ["preventive care", "chronic disease management", "women's health"],
    acceptingNew: true,
    photo: "/drbrody.png",
    schedulingUrl: "https://schedule.marshallhealth.org/dr-wells",
    availability: {
      Mon: 3,
      Tue: 8,
      Wed: 5,
    },
  },
];

/**
 * West Virginia demo destinations/clinics
 */
export const DEMO_DESTINATIONS = [
  {
    id: "dest-charleston-pcp",
    name: "Charleston Primary Care Associates",
    serviceLine: "primary_care",
    address: "501 Morris St, Ste 200, Charleston, WV 25301",
    phone: "3043456789",
    phoneDisplay: "(304) 345-6789",
    bookingUrl: "https://schedule.charlestonclinic.com",
  },
  {
    id: "dest-huntington-pcp",
    name: "Marshall Health Family Medicine",
    serviceLine: "primary_care",
    address: "1 Medical Center Dr, Huntington, WV 25701",
    phone: "3046961234",
    phoneDisplay: "(304) 696-1234",
    bookingUrl: "https://schedule.marshallhealth.org",
  },
  {
    id: "dest-morgantown-uc",
    name: "WVU Urgent Care - Morgantown",
    serviceLine: "urgent_care",
    address: "1 Medical Center Dr, Morgantown, WV 26506",
    phone: "3042934500",
    phoneDisplay: "(304) 293-4500",
  },
  {
    id: "dest-charleston-uc",
    name: "CAMC Urgent Care - Kanawha City",
    serviceLine: "urgent_care",
    address: "5100 MacCorkle Ave SE, Charleston, WV 25304",
    phone: "3043884567",
    phoneDisplay: "(304) 388-4567",
  },
];

/**
 * Get demo providers, optionally filtered by specialty
 */
export function getDemoProviders(
  specialty?: string,
  limit = 3
): UIProviderPreview[] {
  let providers = [...DEMO_PROVIDERS_PREVIEW];

  if (specialty) {
    // Update specialty in demo data to match requested
    providers = providers.map((p) => ({
      ...p,
      specialty: specialty.charAt(0).toUpperCase() + specialty.slice(1),
    }));
  }

  return providers.slice(0, limit);
}

/**
 * Get demo providers for full listing
 */
export function getDemoProvidersFull(
  type?: string,
  limit = 10
): UIProviderFull[] {
  let providers = [...DEMO_PROVIDERS];

  if (type) {
    providers = providers.map((p) => ({
      ...p,
      type: type.charAt(0).toUpperCase() + type.slice(1),
    }));
  }

  return providers.slice(0, limit);
}
