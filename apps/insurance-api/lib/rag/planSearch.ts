/**
 * Plan-Locked RAG Search Service
 * 
 * Searches insurance document chunks filtered by selected plan.
 * Used by both the web UI (dropdown selection) and voice AI.
 */

import { SearchClient, AzureKeyCredential } from "@azure/search-documents";

// ─────────────────────────────────────────────────────────────────────────────
// Configuration
// ─────────────────────────────────────────────────────────────────────────────

const AZURE_SEARCH_ENDPOINT = process.env.AZURE_SEARCH_ENDPOINT!;
const AZURE_SEARCH_API_KEY = process.env.AZURE_SEARCH_API_KEY!;
const INDEX_NAME = process.env.AZURE_SEARCH_CHUNKS_INDEX || "insurance-chunks";

// ─────────────────────────────────────────────────────────────────────────────
// Plan Mapping (Label → Filename → Plan ID)
// ─────────────────────────────────────────────────────────────────────────────

export interface PlanMapping {
  label: string;
  filename: string;
  planId: string;
  category: "peia" | "medicaid" | "chip" | "employer" | "marketplace" | "medicare" | "military";
  /** Related plans to also search (for rules docs, drug lists, etc.) */
  relatedPlanIds?: string[];
}

/**
 * West Virginia plan mappings
 * Maps user-facing labels to internal plan IDs
 */
export const WV_PLANS: PlanMapping[] = [
  // ═══ PEIA (State Employees) ═══
  {
    label: "PEIA - Plan A (State Employees)",
    filename: "PEIA_A.pdf",
    planId: "WV_PEIA_A",
    category: "peia",
    relatedPlanIds: ["WV_PEIA_RULES_ABD", "WV_REF_PEIA_DRUG"],
  },
  {
    label: "PEIA - Plan B (State Employees)",
    filename: "PEIA_B.pdf",
    planId: "WV_PEIA_B",
    category: "peia",
    relatedPlanIds: ["WV_PEIA_RULES_ABD", "WV_REF_PEIA_DRUG"],
  },
  {
    label: "PEIA - Plan C (State Employees)",
    filename: "PEIA_C.pdf",
    planId: "WV_PEIA_C",
    category: "peia",
    relatedPlanIds: ["WV_PEIA_RULES_C", "WV_REF_PEIA_DRUG"],
  },
  {
    label: "PEIA - Rules (Plans A/B/D)",
    filename: "PEIA_RULES_ABD.pdf",
    planId: "WV_PEIA_RULES_ABD",
    category: "peia",
  },
  {
    label: "PEIA - Rules (Plan C)",
    filename: "PEIA_RULES_C.pdf",
    planId: "WV_PEIA_RULES_C",
    category: "peia",
  },

  // ═══ Medicaid MCOs ═══
  {
    label: "Aetna Better Health - Medicaid",
    filename: "MCO_AETNA.pdf",
    planId: "WV_MCO_AETNA",
    category: "medicaid",
    relatedPlanIds: ["WV_MEDICAID_PDL", "WV_REF_MED_COST"],
  },
  {
    label: "Wellpoint - Medicaid",
    filename: "MCO_WELL.pdf",
    planId: "WV_MCO_WELL",
    category: "medicaid",
    relatedPlanIds: ["WV_MEDICAID_PDL", "WV_REF_MED_COST"],
  },
  {
    label: "The Health Plan - Medicaid (Mountain Health Trust)",
    filename: "MCO_THP.pdf",
    planId: "WV_MCO_THP",
    category: "medicaid",
    relatedPlanIds: ["WV_MEDICAID_PDL", "WV_REF_MED_COST"],
  },
  {
    label: "Highmark Health Options - Medicaid",
    filename: "HM_MCD.pdf",
    planId: "WV_HM_MCD",
    category: "medicaid",
    relatedPlanIds: ["WV_MEDICAID_PDL", "WV_REF_MED_COST"],
  },
  {
    label: "WV Medicaid - Fee For Service (Green Card)",
    filename: "MED_FFS.pdf",
    planId: "WV_MED_FFS",
    category: "medicaid",
    relatedPlanIds: ["WV_MEDICAID_PDL", "WV_REF_MED_COST"],
  },
  {
    label: "Mountain Health Promise (Foster/Specialized)",
    filename: "MHP_FOSTER.pdf",
    planId: "WV_MHP_FOSTER",
    category: "medicaid",
    relatedPlanIds: ["WV_MEDICAID_PDL", "WV_REF_MED_COST"],
  },

  // ═══ CHIP ═══
  {
    label: "WV CHIP - Gold/Blue (Kids)",
    filename: "CHIP_WV.pdf",
    planId: "WV_CHIP_WV",
    category: "chip",
    relatedPlanIds: ["WV_MEDICAID_PDL", "WV_REF_MED_COST", "WV_REF_CHIP_DRUG"],
  },

  // ═══ Highmark BCBS ═══
  {
    label: "Highmark BCBS - Employer Plan (Auth & Medical Necessity)",
    filename: "HM_COMM_AUTH.pdf",
    planId: "WV_HM_COMM_AUTH",
    category: "employer",
  },
  {
    label: "Highmark BCBS - Employer Plan (Billing & Payment)",
    filename: "HM_COMM_BILLING.pdf",
    planId: "WV_HM_COMM_BILLING",
    category: "employer",
  },
  {
    label: "Highmark BCBS - Marketplace (ACA) - Gold",
    filename: "HIGH_ACA_GOLD.pdf", // Note: actual filename differs from user's list
    planId: "WV_HIGH_ACA_GOLD",
    category: "marketplace",
    relatedPlanIds: ["WV_REF_HIGH_DRUG"],
  },
  {
    label: "Highmark BCBS - Marketplace (ACA) - Silver",
    filename: "HIGH_ACA_SILV.pdf",
    planId: "WV_HIGH_ACA_SILV",
    category: "marketplace",
    relatedPlanIds: ["WV_REF_HIGH_DRUG"],
  },
  {
    label: "Highmark BCBS - Marketplace (ACA) - Bronze",
    filename: "HIGH_ACA_BRNZ.pdf",
    planId: "WV_HIGH_ACA_BRNZ",
    category: "marketplace",
    relatedPlanIds: ["WV_REF_HIGH_DRUG"],
  },
  {
    label: "Highmark BCBS - Marketplace (ACA) - HSA",
    filename: "HIGH_ACA_HSA.pdf",
    planId: "WV_HIGH_ACA_HSA",
    category: "marketplace",
    relatedPlanIds: ["WV_REF_HIGH_DRUG"],
  },

  // ═══ CareSource ═══
  {
    label: "CareSource - Marketplace (ACA) - Gold",
    filename: "CS_ACA_GOLD.pdf",
    planId: "WV_CS_ACA_GOLD",
    category: "marketplace",
    relatedPlanIds: ["WV_CS_RULES", "WV_REF_CS_DRUG", "WV_CS_PA_LIST"],
  },
  {
    label: "CareSource - Marketplace (ACA) - Silver",
    filename: "CS_ACA_SILV.pdf",
    planId: "WV_CS_ACA_SILV",
    category: "marketplace",
    relatedPlanIds: ["WV_CS_RULES", "WV_REF_CS_DRUG", "WV_CS_PA_LIST"],
  },
  {
    label: "CareSource - Marketplace (ACA) - Bronze",
    filename: "CS_ACA_BRNZ.pdf",
    planId: "WV_CS_ACA_BRNZ",
    category: "marketplace",
    relatedPlanIds: ["WV_CS_RULES", "WV_REF_CS_DRUG", "WV_CS_PA_LIST"],
  },
  {
    label: "CareSource - All Plans (Rules)",
    filename: "CS_RULES.pdf",
    planId: "WV_CS_RULES",
    category: "marketplace",
  },

  // ═══ The Health Plan (Commercial) ═══
  {
    label: "The Health Plan - Employer (Commercial)",
    filename: "THP_COMM.pdf",
    planId: "WV_THP_COMM",
    category: "employer",
  },
  {
    label: "The Health Plan - Individual (Off-Exchange)",
    filename: "THP_INDIV.pdf",
    planId: "WV_THP_INDIV",
    category: "employer",
    relatedPlanIds: ["WV_THP_COMM"],
  },

  // ═══ Other Employer Plans ═══
  {
    label: "Peak Health - Employee Plan (Commercial)",
    filename: "PEAK_COMM.pdf",
    planId: "WV_PEAK_COMM",
    category: "employer",
  },
  {
    label: "UnitedHealthcare - Employer Plan (Job)",
    filename: "UHC_COMM.pdf",
    planId: "WV_UHC_COMM",
    category: "employer",
  },
  {
    label: "Aetna - Employer Plan (Job)",
    filename: "AETNA_COMM.pdf",
    planId: "WV_AETNA_COMM",
    category: "employer",
  },
  {
    label: "Cigna - Employer Plan (Job)",
    filename: "CIGNA_COMM.pdf",
    planId: "WV_CIGNA_COMM",
    category: "employer",
  },

  // ═══ Medicare ═══
  {
    label: "Humana - Medicare Advantage (Gold Plus)",
    filename: "HUM_MAPD.pdf",
    planId: "WV_HUM_MAPD",
    category: "medicare",
  },
  {
    label: "Humana - PEIA (Retired Teachers)",
    filename: "HUM_PEIA.pdf",
    planId: "WV_HUM_PEIA",
    category: "medicare",
  },
  {
    label: "Peak Health - Medicare Advantage (Standard)",
    filename: "PEAK_MAPD.pdf",
    planId: "WV_PEAK_MAPD",
    category: "medicare",
  },
  {
    label: "Original Medicare (Red/White/Blue Card)",
    filename: "MED_ORIG.pdf",
    planId: "WV_MED_ORIG",
    category: "medicare",
  },
  {
    label: "UnitedHealthcare - Medicare Advantage (AARP)",
    filename: "UHC_MA.pdf",
    planId: "WV_UHC_MA",
    category: "medicare",
  },
  {
    label: "Aetna - Medicare Advantage (Eagle/Premier)",
    filename: "AETNA_MA.pdf",
    planId: "WV_AETNA_MA",
    category: "medicare",
  },
  {
    label: "Highmark - Medicare Advantage (Freedom Blue)",
    filename: "HM_MA_BLUE.pdf",
    planId: "WV_HM_MA_BLUE",
    category: "medicare",
  },

  // ═══ Military ═══
  {
    label: "Tricare East - Military/Vets",
    filename: "TRI_EAST.pdf",
    planId: "WV_TRI_EAST",
    category: "military",
  },
];

// State registry
const STATE_PLANS: Record<string, PlanMapping[]> = {
  WV: WV_PLANS,
};

// ─────────────────────────────────────────────────────────────────────────────
// Plan Lookup Functions
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Get all available plans for a state (for dropdown menus)
 */
export function getPlansForState(stateCode: string): PlanMapping[] {
  return STATE_PLANS[stateCode.toUpperCase()] || [];
}

/**
 * Get plans grouped by category (for organized dropdowns)
 */
export function getPlansGroupedByCategory(stateCode: string): Record<string, PlanMapping[]> {
  const plans = getPlansForState(stateCode);
  const grouped: Record<string, PlanMapping[]> = {};
  
  for (const plan of plans) {
    if (!grouped[plan.category]) {
      grouped[plan.category] = [];
    }
    grouped[plan.category].push(plan);
  }
  
  return grouped;
}

/**
 * Find a plan by its label (for dropdown selection)
 */
export function findPlanByLabel(stateCode: string, label: string): PlanMapping | undefined {
  const plans = getPlansForState(stateCode);
  return plans.find((p) => p.label.toLowerCase() === label.toLowerCase());
}

/**
 * Find a plan by its plan ID
 */
export function findPlanById(stateCode: string, planId: string): PlanMapping | undefined {
  const plans = getPlansForState(stateCode);
  return plans.find((p) => p.planId === planId);
}

/**
 * Fuzzy match plan by partial name (for voice AI)
 * Returns the best matching plan or undefined
 */
export function fuzzyMatchPlan(stateCode: string, query: string): PlanMapping | undefined {
  const plans = getPlansForState(stateCode);
  const normalizedQuery = query.toLowerCase().trim();
  
  // Try exact match first
  const exact = plans.find((p) => p.label.toLowerCase() === normalizedQuery);
  if (exact) return exact;

  // Try partial matches
  const keywords = normalizedQuery.split(/\s+/);
  let bestMatch: PlanMapping | undefined;
  let bestScore = 0;

  for (const plan of plans) {
    const labelLower = plan.label.toLowerCase();
    let score = 0;

    for (const keyword of keywords) {
      if (labelLower.includes(keyword)) {
        score += keyword.length;
      }
    }

    // Bonus for category matches
    if (normalizedQuery.includes("peia") && plan.category === "peia") score += 10;
    if (normalizedQuery.includes("medicaid") && plan.category === "medicaid") score += 10;
    if (normalizedQuery.includes("medicare") && plan.category === "medicare") score += 10;
    if (normalizedQuery.includes("chip") && plan.category === "chip") score += 10;
    if (normalizedQuery.includes("marketplace") && plan.category === "marketplace") score += 10;
    if (normalizedQuery.includes("aca") && plan.category === "marketplace") score += 10;
    if (normalizedQuery.includes("employer") && plan.category === "employer") score += 10;

    // Metal tier matching for ACA plans - default to Silver (benchmark) if no tier specified
    const hasBronze = normalizedQuery.includes("bronze");
    const hasSilver = normalizedQuery.includes("silver");
    const hasGold = normalizedQuery.includes("gold");
    const hasHsa = normalizedQuery.includes("hsa");
    const hasMetalTier = hasBronze || hasSilver || hasGold || hasHsa;

    if (plan.category === "marketplace") {
      if (hasBronze && labelLower.includes("bronze")) score += 20;
      else if (hasSilver && labelLower.includes("silver")) score += 20;
      else if (hasGold && labelLower.includes("gold")) score += 20;
      else if (hasHsa && labelLower.includes("hsa")) score += 20;
      // Default to Silver if no metal tier specified (Silver is benchmark plan)
      else if (!hasMetalTier && labelLower.includes("silver")) score += 5;
    }

    // Specific insurer matching
    if (normalizedQuery.includes("highmark") && labelLower.includes("highmark")) score += 15;
    if (normalizedQuery.includes("caresource") && labelLower.includes("caresource")) score += 15;
    if (normalizedQuery.includes("aetna") && labelLower.includes("aetna")) score += 15;
    if (normalizedQuery.includes("wellpoint") && labelLower.includes("wellpoint")) score += 15;
    if (normalizedQuery.includes("humana") && labelLower.includes("humana")) score += 15;
    if (normalizedQuery.includes("uhc") && labelLower.includes("unitedhealthcare")) score += 15;
    if (normalizedQuery.includes("united") && labelLower.includes("unitedhealthcare")) score += 15;
    if (normalizedQuery.includes("cigna") && labelLower.includes("cigna")) score += 15;
    if (normalizedQuery.includes("tricare") && labelLower.includes("tricare")) score += 15;
    if (normalizedQuery.includes("peak") && labelLower.includes("peak")) score += 15;
    if ((normalizedQuery.includes("health plan") || normalizedQuery.includes("thp")) && labelLower.includes("the health plan")) score += 15;

    if (score > bestScore) {
      bestScore = score;
      bestMatch = plan;
    }
  }

  return bestScore > 0 ? bestMatch : undefined;
}

// ─────────────────────────────────────────────────────────────────────────────
// Search Result Types
// ─────────────────────────────────────────────────────────────────────────────

export interface SearchChunk {
  id: string;
  content: string;
  score: number;
  sourceFilename: string;
  planId: string;
  stateCode: string;
  chunkIndex?: number;
  totalChunks?: number;
}

export interface PlanSearchResult {
  plan: PlanMapping;
  query: string;
  chunks: SearchChunk[];
  totalMatches: number;
  searchDurationMs: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Plan-Locked Search
// ─────────────────────────────────────────────────────────────────────────────

let searchClient: SearchClient<any> | null = null;

function getSearchClient(): SearchClient<any> {
  if (!searchClient) {
    if (!AZURE_SEARCH_ENDPOINT || !AZURE_SEARCH_API_KEY) {
      throw new Error("Missing AZURE_SEARCH_ENDPOINT or AZURE_SEARCH_API_KEY");
    }
    searchClient = new SearchClient(
      AZURE_SEARCH_ENDPOINT,
      INDEX_NAME,
      new AzureKeyCredential(AZURE_SEARCH_API_KEY)
    );
  }
  return searchClient;
}

// Drug-related keywords that should boost formulary docs
const DRUG_KEYWORDS = [
  // Common terms
  "drug", "medication", "prescription", "rx", "medicine", "meds", "pharmacy", "formulary",
  // Tier/cost terms
  "tier", "copay", "covered", "generic", "brand", "preferred", "non-preferred",
  // Prior auth terms  
  "prior auth", "step therapy", "quantity limit",
  // Action terms (switching, refills, etc.)
  "switch", "refill", "fill", "dispense",
  // Common drug names
  "ozempic", "wegovy", "adderall", "vyvanse", "insulin", "amoxicillin", "antibiotic",
  "metformin", "lipitor", "atorvastatin", "lisinopril", "gabapentin", "omeprazole",
];

/**
 * Detect if a query is about drugs/medications
 */
function isDrugRelatedQuery(query: string): boolean {
  const q = query.toLowerCase();
  return DRUG_KEYWORDS.some((kw) => q.includes(kw));
}

/**
 * Get drug formulary plan IDs for a given plan category
 */
function getDrugFormularyPlanIds(category: string, stateCode: string): string[] {
  const prefix = stateCode.toUpperCase();
  switch (category) {
    case "peia":
      return [`${prefix}_REF_PEIA_DRUG`];
    case "medicaid":
    case "chip":
      return [`${prefix}_MEDICAID_PDL`, `${prefix}_REF_MED_COST`];
    case "marketplace":
      return [`${prefix}_REF_HIGH_DRUG`, `${prefix}_REF_CS_DRUG`];
    default:
      return [];
  }
}

/**
 * Search for relevant chunks within a specific plan
 * 
 * @param planId - The plan ID to search within (e.g., "WV_PEIA_A")
 * @param query - The user's question
 * @param options - Search options
 * @returns Search results with relevant chunks
 */
export async function searchPlan(
  planId: string,
  query: string,
  options: {
    /** Include related plans in search (rules docs, drug lists, etc.) */
    includeRelated?: boolean;
    /** Maximum number of chunks to return */
    top?: number;
    /** State code (for resolving related plans) */
    stateCode?: string;
  } = {}
): Promise<PlanSearchResult> {
  const { includeRelated = true, top = 10, stateCode = "WV" } = options;
  const startTime = Date.now();

  // Find the plan mapping
  const plan = findPlanById(stateCode, planId);
  if (!plan) {
    throw new Error(`Plan not found: ${planId}`);
  }

  // Build the list of plan IDs to search
  const planIdsToSearch = [planId];
  if (includeRelated && plan.relatedPlanIds) {
    planIdsToSearch.push(...plan.relatedPlanIds);
  }

  // If query is about drugs, ensure we include drug formulary docs
  const isDrugQuery = isDrugRelatedQuery(query);
  if (isDrugQuery) {
    const drugFormularies = getDrugFormularyPlanIds(plan.category, stateCode);
    for (const df of drugFormularies) {
      if (!planIdsToSearch.includes(df)) {
        planIdsToSearch.push(df);
      }
    }
  }

  // Build the filter
  const planFilter = planIdsToSearch
    .map((id) => `plan_id eq '${id}'`)
    .join(" or ");
  const filter = `(${planFilter})`;

  // Execute search
  const client = getSearchClient();
  const results = await client.search(query, {
    filter,
    top,
    select: ["id", "content", "source_filename", "plan_id", "state_code", "chunk_index", "total_chunks"],
    queryType: "simple",
    searchMode: "any",
  });

  // Collect results
  let chunks: SearchChunk[] = [];
  for await (const result of results.results) {
    const doc = result.document;
    chunks.push({
      id: doc.id,
      content: doc.content,
      score: result.score || 0,
      sourceFilename: doc.source_filename,
      planId: doc.plan_id,
      stateCode: doc.state_code,
      chunkIndex: doc.chunk_index,
      totalChunks: doc.total_chunks,
    });
  }

  // For drug queries, boost formulary docs to the top
  if (isDrugQuery && chunks.length > 0) {
    const drugFormularies = getDrugFormularyPlanIds(plan.category, stateCode);
    chunks = chunks.sort((a, b) => {
      const aIsDrugDoc = drugFormularies.includes(a.planId);
      const bIsDrugDoc = drugFormularies.includes(b.planId);
      if (aIsDrugDoc && !bIsDrugDoc) return -1;
      if (!aIsDrugDoc && bIsDrugDoc) return 1;
      return b.score - a.score; // Otherwise sort by score
    });
  }

  return {
    plan,
    query,
    chunks,
    totalMatches: chunks.length,
    searchDurationMs: Date.now() - startTime,
  };
}

/**
 * Search by plan label (for UI dropdown selection)
 */
export async function searchByPlanLabel(
  stateCode: string,
  planLabel: string,
  query: string,
  options: { includeRelated?: boolean; top?: number } = {}
): Promise<PlanSearchResult> {
  const plan = findPlanByLabel(stateCode, planLabel);
  if (!plan) {
    throw new Error(`Plan not found: ${planLabel}`);
  }
  return searchPlan(plan.planId, query, { ...options, stateCode });
}

/**
 * Search with fuzzy plan matching (for voice AI)
 * First identifies the plan from the user's description, then searches
 */
export async function searchWithFuzzyPlan(
  stateCode: string,
  planDescription: string,
  query: string,
  options: { includeRelated?: boolean; top?: number } = {}
): Promise<PlanSearchResult & { matchedFromDescription: string }> {
  const plan = fuzzyMatchPlan(stateCode, planDescription);
  if (!plan) {
    throw new Error(`Could not identify plan from: "${planDescription}"`);
  }
  const result = await searchPlan(plan.planId, query, { ...options, stateCode });
  return {
    ...result,
    matchedFromDescription: planDescription,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// RAG Context Builder
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Build a context string for LLM from search results
 * Formats the chunks into a clean context block
 */
export function buildRAGContext(result: PlanSearchResult, maxTokens: number = 4000): string {
  const chunks = result.chunks;
  if (chunks.length === 0) {
    return `No relevant information found for ${result.plan.label}.`;
  }

  let context = `## Insurance Plan: ${result.plan.label}\n\n`;
  let estimatedTokens = context.length / 4;
  const tokensPerChunk = maxTokens / chunks.length;

  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    let content = chunk.content;

    // Truncate if needed to stay within token budget
    const maxChars = Math.min(content.length, tokensPerChunk * 4);
    if (content.length > maxChars) {
      content = content.slice(0, maxChars) + "...";
    }

    const source = chunk.sourceFilename !== result.plan.filename 
      ? ` (from ${chunk.sourceFilename})`
      : "";
    
    context += `### Source ${i + 1}${source}\n${content}\n\n`;
    estimatedTokens += content.length / 4;

    if (estimatedTokens >= maxTokens) break;
  }

  return context.trim();
}

/**
 * Format dropdown options for UI
 */
export function getDropdownOptions(stateCode: string): Array<{ value: string; label: string; category: string }> {
  const plans = getPlansForState(stateCode);
  return plans.map((p) => ({
    value: p.planId,
    label: p.label,
    category: p.category,
  }));
}

