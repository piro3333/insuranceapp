/**
 * Service Lines / Destination Types
 *
 * These define the types of care destinations that can be routed to.
 * Used for destination classification and fallback chain ordering.
 *
 * NOTE: OpenScope is for NON-EMERGENT navigation only.
 * Emergency service line exists for schema completeness but is NOT
 * used in routing. If emergency indicators are detected, routing
 * stops with a safety interrupt message.
 */

export const SERVICE_LINES = {
  /** Emergency Department - NOT routed to, safety interrupt only */
  EMERGENCY: "emergency",
  /** Urgent Care - walk-in, same-day for non-emergent issues */
  URGENT_CARE: "urgent_care",
  /** Primary Care Provider - scheduled appointments */
  PRIMARY_CARE: "primary_care",
  /** Access Center / Nurse Line - callback/triage by phone */
  ACCESS_CENTER: "access_center",
  /** Specialty Care - specific specialties */
  SPECIALTY: "specialty",
  /** Behavioral Health - mental health specific */
  BEHAVIORAL_HEALTH: "behavioral_health",
  /** Virtual/Telehealth */
  TELEHEALTH: "telehealth",
} as const;

export type ServiceLine = (typeof SERVICE_LINES)[keyof typeof SERVICE_LINES];

export const SERVICE_LINE_VALUES = Object.values(SERVICE_LINES);

/**
 * Human-readable labels for service lines
 */
export const SERVICE_LINE_LABELS: Record<ServiceLine, string> = {
  [SERVICE_LINES.EMERGENCY]: "Emergency Department",
  [SERVICE_LINES.URGENT_CARE]: "Urgent Care",
  [SERVICE_LINES.PRIMARY_CARE]: "Primary Care",
  [SERVICE_LINES.ACCESS_CENTER]: "Access Center / Nurse Line",
  [SERVICE_LINES.SPECIALTY]: "Specialty Care",
  [SERVICE_LINES.BEHAVIORAL_HEALTH]: "Behavioral Health",
  [SERVICE_LINES.TELEHEALTH]: "Telehealth / Virtual Care",
};

/**
 * Default fallback chain for non-emergent routing.
 * Lower index = higher priority.
 *
 * NOTE: No emergency/ED in this chain. ED is never routed to.
 * If emergency indicators are detected, routing stops with safety interrupt.
 */
export const DEFAULT_FALLBACK_CHAIN: ServiceLine[] = [
  SERVICE_LINES.URGENT_CARE,
  SERVICE_LINES.PRIMARY_CARE,
  SERVICE_LINES.ACCESS_CENTER,
];

/**
 * @deprecated Emergency fallback chains are not used.
 * OpenScope is non-emergent only. Safety interrupt replaces emergency routing.
 * Kept for schema backwards compatibility - will be removed in future version.
 */
export const EMERGENCY_FALLBACK_CHAIN: ServiceLine[] = [];

export function isValidServiceLine(value: string): value is ServiceLine {
  return SERVICE_LINE_VALUES.includes(value as ServiceLine);
}

/**
 * Acuity levels - used for prioritization in routing
 */
export const ACUITY_LEVELS = {
  EMERGENCY: 1,
  URGENT: 2,
  ROUTINE: 3,
  PREVENTIVE: 4,
} as const;

export type AcuityLevel = (typeof ACUITY_LEVELS)[keyof typeof ACUITY_LEVELS];
