/**
 * OpenScope Symptom Buckets
 *
 * These 13 buckets represent the standard symptom classification categories
 * used for routing decisions. Buckets are NOT configurable per-tenant;
 * tenants configure routing rules FOR these buckets.
 */

export const SYMPTOM_BUCKETS = {
  RESPIRATORY: "respiratory",
  GASTROINTESTINAL: "gastrointestinal",
  CARDIAC: "cardiac",
  NEUROLOGICAL: "neurological",
  MUSCULOSKELETAL: "musculoskeletal",
  DERMATOLOGICAL: "dermatological",
  GENITOURINARY: "genitourinary",
  MENTAL_HEALTH: "mental_health",
  EYE_EAR_NOSE_THROAT: "eye_ear_nose_throat",
  ENDOCRINE: "endocrine",
  HEMATOLOGIC: "hematologic",
  INFECTIOUS: "infectious",
  GENERAL_WELLNESS: "general_wellness",
} as const;

export type SymptomBucket = (typeof SYMPTOM_BUCKETS)[keyof typeof SYMPTOM_BUCKETS];

export const SYMPTOM_BUCKET_VALUES = Object.values(SYMPTOM_BUCKETS);

/**
 * Human-readable labels for each bucket
 */
export const BUCKET_LABELS: Record<SymptomBucket, string> = {
  [SYMPTOM_BUCKETS.RESPIRATORY]: "Respiratory",
  [SYMPTOM_BUCKETS.GASTROINTESTINAL]: "Gastrointestinal",
  [SYMPTOM_BUCKETS.CARDIAC]: "Cardiac / Chest",
  [SYMPTOM_BUCKETS.NEUROLOGICAL]: "Neurological",
  [SYMPTOM_BUCKETS.MUSCULOSKELETAL]: "Musculoskeletal",
  [SYMPTOM_BUCKETS.DERMATOLOGICAL]: "Skin / Dermatological",
  [SYMPTOM_BUCKETS.GENITOURINARY]: "Genitourinary",
  [SYMPTOM_BUCKETS.MENTAL_HEALTH]: "Mental Health",
  [SYMPTOM_BUCKETS.EYE_EAR_NOSE_THROAT]: "Eye, Ear, Nose & Throat",
  [SYMPTOM_BUCKETS.ENDOCRINE]: "Endocrine / Metabolic",
  [SYMPTOM_BUCKETS.HEMATOLOGIC]: "Hematologic",
  [SYMPTOM_BUCKETS.INFECTIOUS]: "Infectious Disease",
  [SYMPTOM_BUCKETS.GENERAL_WELLNESS]: "General Wellness",
};

/**
 * Example conditions per bucket (for reference, not exhaustive)
 * This is informational only - not used for routing logic in v1.
 */
export const BUCKET_EXAMPLES: Record<SymptomBucket, string[]> = {
  [SYMPTOM_BUCKETS.RESPIRATORY]: ["cough", "shortness of breath", "wheezing", "sore throat"],
  [SYMPTOM_BUCKETS.GASTROINTESTINAL]: ["nausea", "vomiting", "diarrhea", "abdominal pain"],
  [SYMPTOM_BUCKETS.CARDIAC]: ["chest pain", "palpitations", "swelling in legs"],
  [SYMPTOM_BUCKETS.NEUROLOGICAL]: ["headache", "dizziness", "numbness", "confusion"],
  [SYMPTOM_BUCKETS.MUSCULOSKELETAL]: ["back pain", "joint pain", "muscle strain", "injury"],
  [SYMPTOM_BUCKETS.DERMATOLOGICAL]: ["rash", "itching", "skin lesion", "wound"],
  [SYMPTOM_BUCKETS.GENITOURINARY]: ["painful urination", "frequency", "blood in urine"],
  [SYMPTOM_BUCKETS.MENTAL_HEALTH]: ["anxiety", "depression", "stress", "sleep issues"],
  [SYMPTOM_BUCKETS.EYE_EAR_NOSE_THROAT]: ["ear pain", "vision changes", "sinus congestion"],
  [SYMPTOM_BUCKETS.ENDOCRINE]: ["fatigue", "weight changes", "thyroid symptoms"],
  [SYMPTOM_BUCKETS.HEMATOLOGIC]: ["easy bruising", "unusual bleeding", "anemia symptoms"],
  [SYMPTOM_BUCKETS.INFECTIOUS]: ["fever", "chills", "suspected infection"],
  [SYMPTOM_BUCKETS.GENERAL_WELLNESS]: ["checkup", "preventive care", "vaccination"],
};

export function isValidBucket(value: string): value is SymptomBucket {
  return SYMPTOM_BUCKET_VALUES.includes(value as SymptomBucket);
}

