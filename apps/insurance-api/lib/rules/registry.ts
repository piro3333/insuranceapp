/**
 * Insurance Plan Rules Registry
 * 
 * Deterministic rules for plan document lookups and AI system prompts.
 * Organized by state, with support for:
 * - Backend lookup rules (automatically applied based on plan type)
 * - User-selectable plans (shown in dropdowns)
 */

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export type PlanCategory = 
  | "medicaid"
  | "chip"
  | "medicare"
  | "marketplace"
  | "employer"
  | "peia"
  | "military"
  | "reference";

export type RuleType = "backend_lookup" | "user_selectable";

export interface PlanRule {
  /** Unique identifier for this rule */
  id: string;
  /** How this rule is triggered */
  type: RuleType;
  /** User-facing label for dropdowns (null for backend lookups) */
  label: string | null;
  /** The PDF filename (without path) */
  filename: string;
  /** Full blob path in Azure */
  blobPath: string;
  /** Plan category for filtering/grouping */
  category: PlanCategory;
  /** System prompt / logic instructions for the AI */
  logic: string;
  /** Related documents that should also be checked */
  relatedDocs?: string[];
  /** Conditions that trigger this rule (for backend lookups) */
  triggerConditions?: string[];
  /** Valid date range */
  validFrom?: string;
  validTo?: string;
  /** Additional metadata */
  meta?: Record<string, string>;
}

export interface StateRulesRegistry {
  stateCode: string;
  stateName: string;
  lastUpdated: string;
  rules: PlanRule[];
}

// ─────────────────────────────────────────────────────────────────────────────
// West Virginia Rules
// ─────────────────────────────────────────────────────────────────────────────

export const WV_RULES: StateRulesRegistry = {
  stateCode: "WV",
  stateName: "West Virginia",
  lastUpdated: "2024-12-27",
  rules: [
    // ═══════════════════════════════════════════════════════════════════════
    // BACKEND LOOKUP RULES (Auto-applied based on plan type)
    // ═══════════════════════════════════════════════════════════════════════
    {
      id: "wv_ref_med_cost",
      type: "backend_lookup",
      label: null,
      filename: "REF_MED_COST.pdf",
      blobPath: "states/WV/REF_MED_COST.pdf",
      category: "reference",
      logic: "GLOBAL RULE 1: If user has ANY Medicaid or CHIP plan, check this for Price ($0-$3). Valid for SFY 2026.",
      triggerConditions: ["medicaid", "chip"],
    },
    {
      id: "wv_medicaid_pdl",
      type: "backend_lookup",
      label: null,
      filename: "MEDICAID_PDL.pdf",
      blobPath: "states/WV/MEDICAID_PDL.pdf",
      category: "reference",
      logic: "Master Pharmacy Rules for 2026. Covers BOTH Medicaid and CHIP. This list applies to all 3 MCOs (Aetna, Wellpoint, THP). Use for drug coverage, tiers, and clinical PA criteria.",
      triggerConditions: ["medicaid", "chip"],
    },
    {
      id: "wv_ref_peia_drug",
      type: "backend_lookup",
      label: null,
      filename: "REF_PEIA_DRUG.pdf",
      blobPath: "states/WV/REF_PEIA_DRUG.pdf",
      category: "reference",
      logic: "GLOBAL RULE 3: If user has PEIA, check this list. If 'Preferred' -> Quote Tier 2 Copay. If 'Non-Preferred' -> Quote Tier 3. DO NOT use Medicaid rules.",
      triggerConditions: ["peia"],
    },
    {
      id: "wv_ref_high_drug",
      type: "backend_lookup",
      label: null,
      filename: "REF_HIGH_DRUG.pdf",
      blobPath: "states/WV/REF_HIGH_DRUG.pdf",
      category: "reference",
      logic: "Marketplace (my Blue Access WV) Rules. VALID FOR 2026. This is a 'Closed' formulary. Use for Tier status and check for 'Non-Formulary' blocks.",
      triggerConditions: ["marketplace_highmark"],
    },
    {
      id: "wv_ref_cs_drug",
      type: "backend_lookup",
      label: null,
      filename: "REF_CS_DRUG.pdf",
      blobPath: "states/WV/REF_CS_DRUG.pdf",
      category: "reference",
      logic: "GLOBAL RULE 5: If user has CareSource Marketplace (ACA), check this for Tier Status. ACTION: Click '2026 Searchable Formulary' to verify coverage.",
      triggerConditions: ["marketplace_caresource"],
    },
    {
      id: "wv_cs_pa_list",
      type: "backend_lookup",
      label: null,
      filename: "CS_PA_LIST.pdf",
      blobPath: "states/WV/CS_PA_LIST.pdf",
      category: "reference",
      logic: "Clinical Rules. Lists every procedure that requires approval before a doctor can perform it. Essential for 'Will they cover my surgery?' questions.",
      triggerConditions: ["marketplace_caresource"],
    },

    // ═══════════════════════════════════════════════════════════════════════
    // PEIA (State Employees)
    // ═══════════════════════════════════════════════════════════════════════
    {
      id: "wv_peia_a",
      type: "user_selectable",
      label: "PEIA - Plan A (State Employees)",
      filename: "PEIA_A.pdf",
      blobPath: "states/WV/PEIA_A.pdf",
      category: "peia",
      logic: "COSTS: Use Plan A column in this chart. RULES: Check PEIA_RULES_ABD. Valid July 2025-July 2026.",
      relatedDocs: ["PEIA_RULES_ABD.pdf", "REF_PEIA_DRUG.pdf"],
      validFrom: "2025-07-01",
      validTo: "2026-07-01",
    },
    {
      id: "wv_peia_b",
      type: "user_selectable",
      label: "PEIA - Plan B (State Employees)",
      filename: "PEIA_B.pdf",
      blobPath: "states/WV/PEIA_B.pdf",
      category: "peia",
      logic: "COSTS: Use Plan B column in this chart. RULES: Check PEIA_RULES_ABD. Valid July 2025-July 2026.",
      relatedDocs: ["PEIA_RULES_ABD.pdf", "REF_PEIA_DRUG.pdf"],
      validFrom: "2025-07-01",
      validTo: "2026-07-01",
    },
    {
      id: "wv_peia_c",
      type: "user_selectable",
      label: "PEIA - Plan C (State Employees)",
      filename: "PEIA_C.pdf",
      blobPath: "states/WV/PEIA_C.pdf",
      category: "peia",
      logic: "COSTS: Use Plan C column in this chart. RULES: Check PEIA_RULES_C (Distinct HSA Rules). Valid July 2025-July 2026.",
      relatedDocs: ["PEIA_RULES_C.pdf", "REF_PEIA_DRUG.pdf"],
      validFrom: "2025-07-01",
      validTo: "2026-07-01",
    },
    {
      id: "wv_peia_rules_abd",
      type: "user_selectable",
      label: "PEIA - Rules (Plans A/B/D)",
      filename: "PEIA_RULES_ABD.pdf",
      blobPath: "states/WV/PEIA_RULES_ABD.pdf",
      category: "peia",
      logic: "Master Rules for Plans A and B only. Valid July 2025-July 2026.",
      validFrom: "2025-07-01",
      validTo: "2026-07-01",
    },
    {
      id: "wv_peia_rules_c",
      type: "user_selectable",
      label: "PEIA - Rules (Plan C)",
      filename: "PEIA_RULES_C.pdf",
      blobPath: "states/WV/PEIA_RULES_C.pdf",
      category: "peia",
      logic: "Master Rules for Plan C (HSA) only. Valid July 2025-July 2026.",
      validFrom: "2025-07-01",
      validTo: "2026-07-01",
    },

    // ═══════════════════════════════════════════════════════════════════════
    // MEDICAID MCOs
    // ═══════════════════════════════════════════════════════════════════════
    {
      id: "wv_mco_aetna",
      type: "user_selectable",
      label: "Aetna Better Health - Medicaid",
      filename: "MCO_AETNA.pdf",
      blobPath: "states/WV/MCO_AETNA.pdf",
      category: "medicaid",
      logic: "Use for Perks/Referrals. For Drugs/Cost: YOU MUST CHECK MEDICAID_PDL and REF_MED_COST.",
      relatedDocs: ["MEDICAID_PDL.pdf", "REF_MED_COST.pdf"],
    },
    {
      id: "wv_mco_wellpoint",
      type: "user_selectable",
      label: "Wellpoint - Medicaid",
      filename: "MCO_WELL.pdf",
      blobPath: "states/WV/MCO_WELL.pdf",
      category: "medicaid",
      logic: "SFY 2026 RULES (July 25-July 26). This is the 'Mountain Health Trust' plan. Covers Medicaid & CHIP. Use for Perks/Referrals. For Drugs/Cost: YOU MUST CHECK MEDICAID_PDL and REF_MED_COST.",
      relatedDocs: ["MEDICAID_PDL.pdf", "REF_MED_COST.pdf"],
      validFrom: "2025-07-01",
      validTo: "2026-07-01",
    },
    {
      id: "wv_mco_thp",
      type: "user_selectable",
      label: "The Health Plan - Medicaid (Mountain Health Trust)",
      filename: "MCO_THP.pdf",
      blobPath: "states/WV/MCO_THP.pdf",
      category: "medicaid",
      logic: "SFY 2026 RULES (July 25-July 26). This is the 'Mountain Health Trust' plan. Covers Medicaid & CHIP. Use for Perks/Referrals. For Drugs/Cost: YOU MUST CHECK MEDICAID_PDL and REF_MED_COST.",
      relatedDocs: ["MEDICAID_PDL.pdf", "REF_MED_COST.pdf"],
      validFrom: "2025-07-01",
      validTo: "2026-07-01",
    },
    {
      id: "wv_hm_mcd",
      type: "user_selectable",
      label: "Highmark Health Options - Medicaid",
      filename: "HM_MCD.pdf",
      blobPath: "states/WV/HM_MCD.pdf",
      category: "medicaid",
      logic: "Medicaid MCO. SFY 2026. Use for Highmark Medicaid members. For Drugs: YOU MUST CHECK MEDICAID_PDL.",
      relatedDocs: ["MEDICAID_PDL.pdf", "REF_MED_COST.pdf"],
      validFrom: "2025-07-01",
      validTo: "2026-07-01",
    },
    {
      id: "wv_med_ffs",
      type: "user_selectable",
      label: "WV Medicaid - Fee For Service (Green Card)",
      filename: "MED_FFS.pdf",
      blobPath: "states/WV/MED_FFS.pdf",
      category: "medicaid",
      logic: "State-Administered Medicaid (No MCO). Use this for users with the 'Green Card'. Covers traditional benefits. For Drugs: YOU MUST CHECK MEDICAID_PDL.",
      relatedDocs: ["MEDICAID_PDL.pdf", "REF_MED_COST.pdf"],
    },
    {
      id: "wv_mhp_foster",
      type: "user_selectable",
      label: "Mountain Health Promise (Foster/Specialized)",
      filename: "MHP_FOSTER.pdf",
      blobPath: "states/WV/MHP_FOSTER.pdf",
      category: "medicaid",
      logic: "Specialized Plan for Foster Care/Adoption Assistance. Administered by Aetna but has unique benefits. Use this handbook for all 'Mountain Health Promise' questions.",
      relatedDocs: ["MEDICAID_PDL.pdf", "REF_MED_COST.pdf"],
    },

    // ═══════════════════════════════════════════════════════════════════════
    // CHIP (Children's Health)
    // ═══════════════════════════════════════════════════════════════════════
    {
      id: "wv_chip",
      type: "user_selectable",
      label: "WV CHIP - Gold/Blue (Kids)",
      filename: "CHIP_WV.pdf",
      blobPath: "states/WV/CHIP_WV.pdf",
      category: "chip",
      logic: "Medical Rules Match Medicaid (See MCO_AETNA/WELL/THP). Use THIS document ONLY for DENTAL and VISION rules specific to CHIP.",
      relatedDocs: ["MEDICAID_PDL.pdf", "REF_MED_COST.pdf"],
    },

    // ═══════════════════════════════════════════════════════════════════════
    // HIGHMARK BCBS
    // ═══════════════════════════════════════════════════════════════════════
    {
      id: "wv_hm_comm_auth",
      type: "user_selectable",
      label: "Highmark BCBS - Employer Plan (Auth & Medical Necessity)",
      filename: "HM_COMM_AUTH.pdf",
      blobPath: "states/WV/HM_COMM_AUTH.pdf",
      category: "employer",
      logic: "Provider Rulebook. USE THIS TO ANSWER: 'Is this treatment covered?' or 'Do I need a referral?'. DO NOT USE FOR PRICES. If user asks for cost, say: 'This service is medically covered if you meet the criteria, but your specific copay depends on your employer's plan design.'",
    },
    {
      id: "wv_hm_comm_billing",
      type: "user_selectable",
      label: "Highmark BCBS - Employer Plan (Billing & Payment)",
      filename: "HM_COMM_BILLING.pdf",
      blobPath: "states/WV/HM_COMM_BILLING.pdf",
      category: "employer",
      logic: "Financial Rules. Covers EOB codes, deductibles, and coordination of benefits.",
    },
    {
      id: "wv_hm_gold",
      type: "user_selectable",
      label: "Highmark BCBS - Marketplace (ACA) - Gold",
      filename: "HIGH_ACA_GOLD.pdf",
      blobPath: "states/WV/HIGH_ACA_GOLD.pdf",
      category: "marketplace",
      logic: "Standard Gold 2026. HIOS: 31274WV0560009-00. Use for $2000 Deductible questions. DRUGS: Check REF_HIGH_DRUG.",
      relatedDocs: ["REF_HIGH_DRUG.pdf"],
      meta: { hios: "31274WV0560009-00" },
    },
    {
      id: "wv_hm_silver",
      type: "user_selectable",
      label: "Highmark BCBS - Marketplace (ACA) - Silver",
      filename: "HIGH_ACA_SILV.pdf",
      blobPath: "states/WV/HIGH_ACA_SILV.pdf",
      category: "marketplace",
      logic: "Standard Silver 2026. HIOS: 31274WV0560008-00. Benchmark plan for WV Marketplace. DRUGS: Check REF_HIGH_DRUG.",
      relatedDocs: ["REF_HIGH_DRUG.pdf"],
      meta: { hios: "31274WV0560008-00" },
    },
    {
      id: "wv_hm_bronze",
      type: "user_selectable",
      label: "Highmark BCBS - Marketplace (ACA) - Bronze",
      filename: "HIGH_ACA_BRNZ.pdf",
      blobPath: "states/WV/HIGH_ACA_BRNZ.pdf",
      category: "marketplace",
      logic: "Standard Bronze 2026. HIOS: 31274WV0560007-00. Standard high deductible choice. DRUGS: Check REF_HIGH_DRUG.",
      relatedDocs: ["REF_HIGH_DRUG.pdf"],
      meta: { hios: "31274WV0560007-00" },
    },
    {
      id: "wv_hm_hsa",
      type: "user_selectable",
      label: "Highmark BCBS - Marketplace (ACA) - HSA",
      filename: "HIGH_ACA_HSA.pdf",
      blobPath: "states/WV/HIGH_ACA_HSA.pdf",
      category: "marketplace",
      logic: "HSA Qualified Plan 2026. HIOS: 31274WV0580002-00. Note: Deductible applies to almost all services including drugs. DRUGS: Check REF_HIGH_DRUG.",
      relatedDocs: ["REF_HIGH_DRUG.pdf"],
      meta: { hios: "31274WV0580002-00" },
    },

    // ═══════════════════════════════════════════════════════════════════════
    // CARESOURCE (ACA Marketplace)
    // ═══════════════════════════════════════════════════════════════════════
    {
      id: "wv_cs_gold",
      type: "user_selectable",
      label: "CareSource - Marketplace (ACA) - Gold",
      filename: "CS_ACA_GOLD.pdf",
      blobPath: "states/WV/CS_ACA_GOLD.pdf",
      category: "marketplace",
      logic: "ACTION: On this page click 'Gold Plans' -> Download 'Gold Zero'. Use this for 2026 Gold Pricing/Deductibles.",
      relatedDocs: ["CS_RULES.pdf", "REF_CS_DRUG.pdf"],
    },
    {
      id: "wv_cs_silver",
      type: "user_selectable",
      label: "CareSource - Marketplace (ACA) - Silver",
      filename: "CS_ACA_SILV.pdf",
      blobPath: "states/WV/CS_ACA_SILV.pdf",
      category: "marketplace",
      logic: "ACTION: On this page click 'Silver Plans' -> Download 'Low Premium Silver'. Use this for 2026 Silver Pricing.",
      relatedDocs: ["CS_RULES.pdf", "REF_CS_DRUG.pdf"],
    },
    {
      id: "wv_cs_bronze",
      type: "user_selectable",
      label: "CareSource - Marketplace (ACA) - Bronze",
      filename: "CS_ACA_BRNZ.pdf",
      blobPath: "states/WV/CS_ACA_BRNZ.pdf",
      category: "marketplace",
      logic: "ACTION: On this page click 'Bronze Plans' -> Download 'Bronze'. Use this for 2026 Bronze Pricing.",
      relatedDocs: ["CS_RULES.pdf", "REF_CS_DRUG.pdf"],
    },
    {
      id: "wv_cs_rules",
      type: "user_selectable",
      label: "CareSource - All Plans (Rules)",
      filename: "CS_RULES.pdf",
      blobPath: "states/WV/CS_RULES.pdf",
      category: "marketplace",
      logic: "Master Rules Doc for all CareSource Exchange plans.",
    },

    // ═══════════════════════════════════════════════════════════════════════
    // THE HEALTH PLAN (Commercial)
    // ═══════════════════════════════════════════════════════════════════════
    {
      id: "wv_thp_comm",
      type: "user_selectable",
      label: "The Health Plan - Employer (Commercial)",
      filename: "THP_COMM.pdf",
      blobPath: "states/WV/THP_COMM.pdf",
      category: "employer",
      logic: "Provider Manual. SEARCH STRATEGY: Look for 'Medical Necessity' and 'Prior Authorization' sections. IF APPROVED: Say 'This is a covered service when medically necessary.' IF PRICING ASKED: 'As a Commercial member, your copay is set by your HR department. I cannot see your specific deductible.'",
    },
    {
      id: "wv_thp_indiv",
      type: "user_selectable",
      label: "The Health Plan - Individual (Off-Exchange)",
      filename: "THP_INDIV.pdf",
      blobPath: "states/WV/THP_INDIV.pdf",
      category: "employer",
      logic: "Use Commercial Rules (See THP_COMM). NOTE: THP is NOT on the 2026 ACA Marketplace. This covers legacy/direct-purchase plans only.",
      relatedDocs: ["THP_COMM.pdf"],
    },

    // ═══════════════════════════════════════════════════════════════════════
    // OTHER EMPLOYER PLANS
    // ═══════════════════════════════════════════════════════════════════════
    {
      id: "wv_peak_comm",
      type: "user_selectable",
      label: "Peak Health - Employee Plan (Commercial)",
      filename: "PEAK_COMM.pdf",
      blobPath: "states/WV/PEAK_COMM.pdf",
      category: "employer",
      logic: "Commercial Plan for Hospital Employees (WVU/Marshall/Valley). Use for rules/referrals. Warn: 'Check your ID card for specific copays as they vary by employer.'",
    },
    {
      id: "wv_uhc_comm",
      type: "user_selectable",
      label: "UnitedHealthcare - Employer Plan (Job)",
      filename: "UHC_COMM.pdf",
      blobPath: "states/WV/UHC_COMM.pdf",
      category: "employer",
      logic: "Administrative Guide. USE THIS FOR: Prior Auth rules and Referral requirements. KEY PHRASE: 'According to UHC provider rules...' WARNING: 'I see that this service is covered for eligible members, but your employer determines the final price. Please log in to myuhc.com to check your specific out-of-pocket cost.'",
    },
    {
      id: "wv_aetna_comm",
      type: "user_selectable",
      label: "Aetna - Employer Plan (Job)",
      filename: "AETNA_COMM.pdf",
      blobPath: "states/WV/AETNA_COMM.pdf",
      category: "employer",
      logic: "National Provider Rules. Covers Precertification, Claims, and Appeals. Use this for 'Medical Necessity' checks. Warn: 'Check patient ID card for specific copays.'",
    },
    {
      id: "wv_cigna_comm",
      type: "user_selectable",
      label: "Cigna - Employer Plan (Job)",
      filename: "CIGNA_COMM.pdf",
      blobPath: "states/WV/CIGNA_COMM.pdf",
      category: "employer",
      logic: "Proxy Policy (OAP). RULES ONLY. Ignore any 'Arizona' or 'Georgia' specific mandates. USE THIS FOR: Definitions of 'Medical Necessity' and 'Experimental Treatment.' IF PRICING ASKED: 'Since you have an employer plan, your copays are unique to your job. I can only confirm the clinical rules, not the dollar amount.'",
    },

    // ═══════════════════════════════════════════════════════════════════════
    // MEDICARE
    // ═══════════════════════════════════════════════════════════════════════
    {
      id: "wv_hum_mapd",
      type: "user_selectable",
      label: "Humana - Medicare Advantage (Gold Plus)",
      filename: "HUM_MAPD.pdf",
      blobPath: "states/WV/HUM_MAPD.pdf",
      category: "medicare",
      logic: "Standard Medicare Advantage (West Virginia). Code H5619-113. VALID FOR 2026. Use this for 'Gold Plus' questions. Covers SilverSneakers/Part D.",
      meta: { planCode: "H5619-113" },
    },
    {
      id: "wv_hum_peia",
      type: "user_selectable",
      label: "Humana - PEIA (Retired Teachers)",
      filename: "HUM_PEIA.pdf",
      blobPath: "states/WV/HUM_PEIA.pdf",
      category: "medicare",
      logic: "Retiree Rules. Covers Plan 1 & 2. Explains the 2026 'Split Plan' (Two ID Cards). Use for Copays/Premiums/SilverSneakers eligibility.",
    },
    {
      id: "wv_peak_mapd",
      type: "user_selectable",
      label: "Peak Health - Medicare Advantage (Standard)",
      filename: "PEAK_MAPD.pdf",
      blobPath: "states/WV/PEAK_MAPD.pdf",
      category: "medicare",
      logic: "Standard WVU/Valley Health Plan. VALID FOR 2026. ACTION: Download 'Vista (PPO)' EOC. Use this for general Peak questions.",
    },
    {
      id: "wv_med_orig",
      type: "user_selectable",
      label: "Original Medicare (Red/White/Blue Card)",
      filename: "MED_ORIG.pdf",
      blobPath: "states/WV/MED_ORIG.pdf",
      category: "medicare",
      logic: "Federal Rules. 2026 Edition.",
    },
    {
      id: "wv_uhc_ma",
      type: "user_selectable",
      label: "UnitedHealthcare - Medicare Advantage (AARP)",
      filename: "UHC_MA.pdf",
      blobPath: "states/WV/UHC_MA.pdf",
      category: "medicare",
      logic: "Medicare Advantage 2026. Code H8211. Use for AARP/UHC Medicare questions. Representative PPO document for WV.",
    },
    {
      id: "wv_aetna_ma",
      type: "user_selectable",
      label: "Aetna - Medicare Advantage (Eagle/Premier)",
      filename: "AETNA_MA.pdf",
      blobPath: "states/WV/AETNA_MA.pdf",
      category: "medicare",
      logic: "Medicare Advantage 2026. Code H3931. Use for Aetna Medicare questions. Representative HMO-POS document for WV.",
    },
    {
      id: "wv_hm_ma_blue",
      type: "user_selectable",
      label: "Highmark - Medicare Advantage (Freedom Blue)",
      filename: "HM_MA_BLUE.pdf",
      blobPath: "states/WV/HM_MA_BLUE.pdf",
      category: "medicare",
      logic: "Medicare Advantage 2026. Freedom Blue PPO. Use for Highmark Senior/Medicare questions. Note: This is a Summary of Benefits (SB).",
    },

    // ═══════════════════════════════════════════════════════════════════════
    // MILITARY
    // ═══════════════════════════════════════════════════════════════════════
    {
      id: "wv_tricare",
      type: "user_selectable",
      label: "Tricare East - Military/Vets",
      filename: "TRI_EAST.pdf",
      blobPath: "states/WV/TRI_EAST.pdf",
      category: "military",
      logic: "Federal Rules. Covers TRICARE East (West Virginia). Use for Prime/Select rules and referral requirements.",
    },
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// Registry Helpers
// ─────────────────────────────────────────────────────────────────────────────

const STATE_REGISTRIES: Record<string, StateRulesRegistry> = {
  WV: WV_RULES,
};

/**
 * Get the rules registry for a state
 */
export function getStateRegistry(stateCode: string): StateRulesRegistry | null {
  return STATE_REGISTRIES[stateCode.toUpperCase()] || null;
}

/**
 * Get all user-selectable plans for a state (for dropdowns)
 */
export function getUserSelectablePlans(stateCode: string): PlanRule[] {
  const registry = getStateRegistry(stateCode);
  if (!registry) return [];
  return registry.rules.filter((r) => r.type === "user_selectable");
}

/**
 * Get all backend lookup rules for a state
 */
export function getBackendLookupRules(stateCode: string): PlanRule[] {
  const registry = getStateRegistry(stateCode);
  if (!registry) return [];
  return registry.rules.filter((r) => r.type === "backend_lookup");
}

/**
 * Get plans by category
 */
export function getPlansByCategory(stateCode: string, category: PlanCategory): PlanRule[] {
  const registry = getStateRegistry(stateCode);
  if (!registry) return [];
  return registry.rules.filter((r) => r.category === category);
}

/**
 * Find a plan rule by ID
 */
export function getPlanById(stateCode: string, planId: string): PlanRule | null {
  const registry = getStateRegistry(stateCode);
  if (!registry) return null;
  return registry.rules.find((r) => r.id === planId) || null;
}

/**
 * Find a plan rule by filename
 */
export function getPlanByFilename(stateCode: string, filename: string): PlanRule | null {
  const registry = getStateRegistry(stateCode);
  if (!registry) return null;
  return registry.rules.find((r) => r.filename === filename) || null;
}

/**
 * Get all related documents for a plan (resolves the full rules)
 */
export function getRelatedDocuments(stateCode: string, planId: string): PlanRule[] {
  const plan = getPlanById(stateCode, planId);
  if (!plan || !plan.relatedDocs) return [];
  
  return plan.relatedDocs
    .map((filename) => getPlanByFilename(stateCode, filename))
    .filter((r): r is PlanRule => r !== null);
}

/**
 * Get backend rules that should be triggered for a given plan category
 */
export function getTriggeredBackendRules(stateCode: string, planCategory: PlanCategory): PlanRule[] {
  const backendRules = getBackendLookupRules(stateCode);
  return backendRules.filter((r) => 
    r.triggerConditions?.includes(planCategory) ||
    r.triggerConditions?.includes(planCategory.split("_")[0]) // Handle "marketplace_highmark" -> "marketplace"
  );
}

/**
 * Build dropdown options grouped by category
 */
export function getDropdownOptions(stateCode: string): Record<string, { label: string; value: string }[]> {
  const plans = getUserSelectablePlans(stateCode);
  const grouped: Record<string, { label: string; value: string }[]> = {};
  
  for (const plan of plans) {
    if (!grouped[plan.category]) {
      grouped[plan.category] = [];
    }
    grouped[plan.category].push({
      label: plan.label!,
      value: plan.id,
    });
  }
  
  return grouped;
}

/**
 * Get all available states
 */
export function getAvailableStates(): { code: string; name: string }[] {
  return Object.values(STATE_REGISTRIES).map((r) => ({
    code: r.stateCode,
    name: r.stateName,
  }));
}

