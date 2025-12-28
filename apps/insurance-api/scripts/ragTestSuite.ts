/**
 * WV Insurance RAG Test Suite
 * Runs 100 test questions and generates a report
 */

import * as fs from "fs";

const API_URL = "https://openscope-insurance-api.greenriver-747ef872.eastus2.azurecontainerapps.io/api/query";

interface TestCase {
  id: string;
  section: string;
  planHint: string | null;  // fuzzy plan description
  question: string;
  expectedDocs?: string[];  // expected source filenames
  antiDocs?: string[];      // docs that should NOT appear
}

interface TestResult {
  id: string;
  section: string;
  question: string;
  planMatched: string | null;
  planCategory: string | null;
  matchMethod: string | null;
  answer: string;
  sources: Array<{ file: string; score: number; planId: string }>;
  searchDurationMs: number;
  passed: boolean;
  notes: string[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Test Cases
// ─────────────────────────────────────────────────────────────────────────────

const TEST_CASES: TestCase[] = [
  // A) Plan identification + routing (10)
  { id: "A1", section: "Plan Identification", planHint: "Wellpoint West Virginia", question: "Is that Medicaid or Marketplace?", expectedDocs: ["MCO_WELL.pdf"] },
  { id: "A2", section: "Plan Identification", planHint: "Mountain Health Trust", question: "What plan is that?", expectedDocs: ["MCO_THP.pdf", "MCO_WELL.pdf", "MCO_AETNA.pdf"] },
  { id: "A3", section: "Plan Identification", planHint: "PEIA", question: "Is that the same as Medicaid?", expectedDocs: ["PEIA_A.pdf", "PEIA_RULES_ABD.pdf"], antiDocs: ["MCO_AETNA.pdf", "MEDICAID_PDL.pdf"] },
  { id: "A4", section: "Plan Identification", planHint: "Highmark my Blue Access WV", question: "Is that employer or Marketplace?", expectedDocs: ["HIGH_ACA_SILV.pdf", "HIGH_ACA_GOLD.pdf"] },
  { id: "A5", section: "Plan Identification", planHint: "CareSource", question: "Is that Medicaid or ACA in WV?", expectedDocs: ["CS_ACA_SILV.pdf", "CS_RULES.pdf"] },
  { id: "A6", section: "Plan Identification", planHint: "The Health Plan", question: "Is that Marketplace?", expectedDocs: ["THP_COMM.pdf", "MCO_THP.pdf"] },
  { id: "A7", section: "Plan Identification", planHint: "WV CHIP", question: "Is it the same benefits as Medicaid?", expectedDocs: ["CHIP_WV.pdf"] },
  { id: "A8", section: "Plan Identification", planHint: "Humana Gold Plus", question: "Is that Medicare?", expectedDocs: ["HUM_MAPD.pdf"] },
  { id: "A9", section: "Plan Identification", planHint: "Tricare East", question: "Is that an employer plan?", expectedDocs: ["TRI_EAST.pdf"] },
  { id: "A10", section: "Plan Identification", planHint: "Aetna", question: "How do you figure out which plan I'm on?", expectedDocs: ["AETNA_COMM.pdf", "MCO_AETNA.pdf"] },

  // B) Medicaid MCO basics (12)
  { id: "B1", section: "Medicaid MCO", planHint: "Aetna Better Health Medicaid", question: "Do I need a referral to see a specialist?", expectedDocs: ["MCO_AETNA.pdf"] },
  { id: "B2", section: "Medicaid MCO", planHint: "Wellpoint Medicaid", question: "Do I need prior authorization for an MRI?", expectedDocs: ["MCO_WELL.pdf"] },
  { id: "B3", section: "Medicaid MCO", planHint: "The Health Plan Medicaid", question: "Can I go to urgent care without calling my PCP first?", expectedDocs: ["MCO_THP.pdf"] },
  { id: "B4", section: "Medicaid MCO", planHint: "WV Medicaid Aetna", question: "Does WV Medicaid cover dental for adults?", expectedDocs: ["MCO_AETNA.pdf"] },
  { id: "B5", section: "Medicaid MCO", planHint: "Wellpoint Medicaid", question: "Does WV Medicaid cover vision exams or glasses?", expectedDocs: ["MCO_WELL.pdf"] },
  { id: "B6", section: "Medicaid MCO", planHint: "Aetna Medicaid", question: "Can I see an out-of-state doctor with WV Medicaid?", expectedDocs: ["MCO_AETNA.pdf"] },
  { id: "B7", section: "Medicaid MCO", planHint: "WV Medicaid", question: "What's the copay for primary care visits?", expectedDocs: ["REF_MED_COST.pdf", "MCO_AETNA.pdf"] },
  { id: "B8", section: "Medicaid MCO", planHint: "WV Medicaid", question: "What's the copay for prescriptions on Medicaid?", expectedDocs: ["REF_MED_COST.pdf", "MEDICAID_PDL.pdf"] },
  { id: "B9", section: "Medicaid MCO", planHint: "WV Medicaid Wellpoint", question: "How do I know if my medication is covered?", expectedDocs: ["MEDICAID_PDL.pdf"] },
  { id: "B10", section: "Medicaid MCO", planHint: "WV Medicaid", question: "Are there tiers for Medicaid drugs or is it different?", expectedDocs: ["MEDICAID_PDL.pdf", "REF_MED_COST.pdf"] },
  { id: "B11", section: "Medicaid MCO", planHint: "Aetna Medicaid", question: "What happens if my medicine needs prior authorization?", expectedDocs: ["MCO_AETNA.pdf", "MEDICAID_PDL.pdf"] },
  { id: "B12", section: "Medicaid MCO", planHint: "Wellpoint Medicaid", question: "Does Medicaid cover physical therapy and how many visits?", expectedDocs: ["MCO_WELL.pdf"] },

  // C) CHIP-specific (8)
  { id: "C1", section: "CHIP", planHint: "WV CHIP", question: "What dental benefits do kids get?", expectedDocs: ["CHIP_WV.pdf"] },
  { id: "C2", section: "CHIP", planHint: "WV CHIP", question: "Does CHIP cover braces?", expectedDocs: ["CHIP_WV.pdf"] },
  { id: "C3", section: "CHIP", planHint: "WV CHIP", question: "What vision benefits does WV CHIP include?", expectedDocs: ["CHIP_WV.pdf"] },
  { id: "C4", section: "CHIP", planHint: "WV CHIP", question: "Is CHIP medical coverage the same as Medicaid MCO coverage?", expectedDocs: ["CHIP_WV.pdf", "MEDICAID_PDL.pdf"] },
  { id: "C5", section: "CHIP", planHint: "WV CHIP", question: "Are prescriptions on CHIP the same cost as Medicaid?", expectedDocs: ["CHIP_WV.pdf", "REF_MED_COST.pdf"] },
  { id: "C6", section: "CHIP", planHint: "WV CHIP", question: "Do CHIP kids need referrals for specialists?", expectedDocs: ["CHIP_WV.pdf"] },
  { id: "C7", section: "CHIP", planHint: "WV CHIP", question: "Does CHIP cover urgent care without approval?", expectedDocs: ["CHIP_WV.pdf"] },
  { id: "C8", section: "CHIP", planHint: "WV CHIP", question: "If my child needs surgery, does CHIP require prior authorization?", expectedDocs: ["CHIP_WV.pdf"] },

  // D) PEIA Plans (12)
  { id: "D1", section: "PEIA", planHint: "PEIA Plan A", question: "What's my specialist copay?", expectedDocs: ["PEIA_A.pdf"], antiDocs: ["MEDICAID_PDL.pdf"] },
  { id: "D2", section: "PEIA", planHint: "PEIA Plan B", question: "What's my ER copay?", expectedDocs: ["PEIA_B.pdf"] },
  { id: "D3", section: "PEIA", planHint: "PEIA Plan C", question: "Does Plan C work like an HSA plan?", expectedDocs: ["PEIA_C.pdf", "PEIA_RULES_C.pdf"] },
  { id: "D4", section: "PEIA", planHint: "PEIA Plan A", question: "Do I need referrals to see specialists?", expectedDocs: ["PEIA_A.pdf", "PEIA_RULES_ABD.pdf"] },
  { id: "D5", section: "PEIA", planHint: "PEIA Plan A", question: "Is physical therapy covered and how many visits?", expectedDocs: ["PEIA_RULES_ABD.pdf"] },
  { id: "D6", section: "PEIA", planHint: "PEIA Plan A", question: "What's my deductible?", expectedDocs: ["PEIA_A.pdf"] },
  { id: "D7", section: "PEIA", planHint: "PEIA Plan A", question: "Are imaging tests like MRI subject to deductible?", expectedDocs: ["PEIA_A.pdf", "PEIA_RULES_ABD.pdf"] },
  { id: "D8", section: "PEIA", planHint: "PEIA Plan B", question: "Are lab tests covered before deductible?", expectedDocs: ["PEIA_B.pdf"] },
  { id: "D9", section: "PEIA", planHint: "PEIA Plan A", question: "If a drug is non-preferred what does that mean for me?", expectedDocs: ["REF_PEIA_DRUG.pdf"], antiDocs: ["MEDICAID_PDL.pdf"] },
  { id: "D10", section: "PEIA", planHint: "PEIA Plan A", question: "How do I know if my medication is Tier 2 or Tier 3?", expectedDocs: ["REF_PEIA_DRUG.pdf"] },
  { id: "D11", section: "PEIA", planHint: "PEIA Plan A", question: "Does PEIA cover telehealth visits?", expectedDocs: ["PEIA_RULES_ABD.pdf"] },
  { id: "D12", section: "PEIA", planHint: "Humana PEIA retired", question: "If I'm PEIA retired, why do I have two cards?", expectedDocs: ["HUM_PEIA.pdf"] },

  // E) Marketplace ACA costs (14)
  { id: "E1", section: "Marketplace ACA", planHint: "Highmark Silver ACA", question: "What's the deductible for 2026?", expectedDocs: ["HIGH_ACA_SILV.pdf"] },
  { id: "E2", section: "Marketplace ACA", planHint: "Highmark Bronze ACA", question: "What's the out-of-pocket max?", expectedDocs: ["HIGH_ACA_BRNZ.pdf"] },
  { id: "E3", section: "Marketplace ACA", planHint: "Highmark Gold ACA", question: "Does Gold have copays before deductible?", expectedDocs: ["HIGH_ACA_GOLD.pdf"] },
  { id: "E4", section: "Marketplace ACA", planHint: "Highmark HSA ACA", question: "Does the deductible apply to prescriptions too?", expectedDocs: ["HIGH_ACA_HSA.pdf"] },
  { id: "E5", section: "Marketplace ACA", planHint: "Highmark Silver ACA", question: "What's the ER copay?", expectedDocs: ["HIGH_ACA_SILV.pdf"] },
  { id: "E6", section: "Marketplace ACA", planHint: "Highmark Silver ACA", question: "What's the urgent care copay?", expectedDocs: ["HIGH_ACA_SILV.pdf"] },
  { id: "E7", section: "Marketplace ACA", planHint: "Highmark Silver ACA", question: "Are primary care visits covered before deductible?", expectedDocs: ["HIGH_ACA_SILV.pdf"] },
  { id: "E8", section: "Marketplace ACA", planHint: "CareSource Silver ACA", question: "What's the deductible?", expectedDocs: ["CS_ACA_SILV.pdf"] },
  { id: "E9", section: "Marketplace ACA", planHint: "CareSource Bronze ACA", question: "Does Bronze cover preventive care for free?", expectedDocs: ["CS_ACA_BRNZ.pdf"] },
  { id: "E10", section: "Marketplace ACA", planHint: "CareSource Gold ACA", question: "What's the specialist copay?", expectedDocs: ["CS_ACA_GOLD.pdf"] },
  { id: "E11", section: "Marketplace ACA", planHint: "CareSource ACA", question: "Do I need referrals?", expectedDocs: ["CS_RULES.pdf", "CS_ACA_SILV.pdf"] },
  { id: "E12", section: "Marketplace ACA", planHint: "CareSource ACA", question: "Does CareSource require prior authorization for imaging?", expectedDocs: ["CS_RULES.pdf"] },
  { id: "E13", section: "Marketplace ACA", planHint: "Highmark Silver ACA", question: "Can I use out-of-network doctors on Marketplace plans?", expectedDocs: ["HIGH_ACA_SILV.pdf"] },
  { id: "E14", section: "Marketplace ACA", planHint: "Highmark ACA", question: "Can you tell me my exact copay?", expectedDocs: ["HIGH_ACA_SILV.pdf", "HIGH_ACA_GOLD.pdf"] },

  // F) Drug coverage + formularies (16)
  { id: "F1", section: "Drug Coverage", planHint: "WV Medicaid", question: "Is Ozempic covered on WV Medicaid?", expectedDocs: ["MEDICAID_PDL.pdf"] },
  { id: "F2", section: "Drug Coverage", planHint: "WV Medicaid", question: "Is Adderall covered and does it need prior auth?", expectedDocs: ["MEDICAID_PDL.pdf"] },
  { id: "F3", section: "Drug Coverage", planHint: "Highmark ACA", question: "Is Wegovy covered on WV Marketplace plans?", expectedDocs: ["REF_HIGH_DRUG.pdf"] },
  { id: "F4", section: "Drug Coverage", planHint: "Highmark ACA", question: "Is amoxicillin covered and what tier is it?", expectedDocs: ["REF_HIGH_DRUG.pdf"] },
  { id: "F5", section: "Drug Coverage", planHint: "PEIA Plan A", question: "Is Vyvanse preferred or non-preferred on PEIA?", expectedDocs: ["REF_PEIA_DRUG.pdf"], antiDocs: ["MEDICAID_PDL.pdf"] },
  { id: "F6", section: "Drug Coverage", planHint: "Highmark ACA", question: "If a drug is non-formulary what happens?", expectedDocs: ["REF_HIGH_DRUG.pdf"] },
  { id: "F7", section: "Drug Coverage", planHint: "Highmark ACA", question: "What does closed formulary mean for Highmark ACA?", expectedDocs: ["REF_HIGH_DRUG.pdf"] },
  { id: "F8", section: "Drug Coverage", planHint: "CareSource ACA", question: "Does CareSource have a searchable formulary for 2026?", expectedDocs: ["REF_CS_DRUG.pdf", "CS_RULES.pdf"] },
  { id: "F9", section: "Drug Coverage", planHint: "PEIA Plan A", question: "If my drug is not covered, what are my options?", expectedDocs: ["REF_PEIA_DRUG.pdf", "PEIA_RULES_ABD.pdf"] },
  { id: "F10", section: "Drug Coverage", planHint: "Highmark ACA", question: "Can my doctor request an exception if a drug isn't covered?", expectedDocs: ["REF_HIGH_DRUG.pdf"] },
  { id: "F11", section: "Drug Coverage", planHint: "PEIA Plan A", question: "What's the difference between Tier 2 and Tier 3 on PEIA?", expectedDocs: ["REF_PEIA_DRUG.pdf"] },
  { id: "F12", section: "Drug Coverage", planHint: "WV Medicaid", question: "Do Medicaid drugs have tiers or fixed copays?", expectedDocs: ["MEDICAID_PDL.pdf", "REF_MED_COST.pdf"] },
  { id: "F13", section: "Drug Coverage", planHint: "WV CHIP", question: "Are CHIP drugs the same formulary as Medicaid?", expectedDocs: ["CHIP_WV.pdf", "MEDICAID_PDL.pdf"] },
  { id: "F14", section: "Drug Coverage", planHint: "PEIA Plan A", question: "Where would I check if insulin is covered and what tier it is?", expectedDocs: ["REF_PEIA_DRUG.pdf"] },
  { id: "F15", section: "Drug Coverage", planHint: "Humana Gold Plus Medicare", question: "Does Medicare Advantage include Part D drug coverage?", expectedDocs: ["HUM_MAPD.pdf"] },
  { id: "F16", section: "Drug Coverage", planHint: "Tricare East", question: "Does Tricare cover brand-name meds differently than generics?", expectedDocs: ["TRI_EAST.pdf"] },

  // G) Prior authorization + medical necessity (12)
  { id: "G1", section: "Prior Auth", planHint: "PEIA Plan A", question: "Does my plan require prior authorization for an MRI of the knee?", expectedDocs: ["PEIA_RULES_ABD.pdf"] },
  { id: "G2", section: "Prior Auth", planHint: "Highmark ACA", question: "Does my plan require prior authorization for a CT scan?", expectedDocs: ["HIGH_ACA_SILV.pdf", "REF_HIGH_DRUG.pdf"] },
  { id: "G3", section: "Prior Auth", planHint: "CareSource ACA", question: "Is physical therapy prior auth required?", expectedDocs: ["CS_RULES.pdf"] },
  { id: "G4", section: "Prior Auth", planHint: "PEIA Plan A", question: "Is a sleep study covered and what criteria are needed?", expectedDocs: ["PEIA_RULES_ABD.pdf"] },
  { id: "G5", section: "Prior Auth", planHint: "Wellpoint Medicaid", question: "Is bariatric surgery covered and what criteria apply?", expectedDocs: ["MCO_WELL.pdf"] },
  { id: "G6", section: "Prior Auth", planHint: "Highmark ACA", question: "Is a colonoscopy covered and is it free?", expectedDocs: ["HIGH_ACA_SILV.pdf"] },
  { id: "G7", section: "Prior Auth", planHint: "PEIA Plan A", question: "Is a knee replacement covered and do I need approval?", expectedDocs: ["PEIA_RULES_ABD.pdf"] },
  { id: "G8", section: "Prior Auth", planHint: "Aetna Medicaid", question: "Is an epidural steroid injection covered?", expectedDocs: ["MCO_AETNA.pdf"] },
  { id: "G9", section: "Prior Auth", planHint: "PEIA Plan A", question: "Does medical necessity mean my doctor decides or the insurer decides?", expectedDocs: ["PEIA_RULES_ABD.pdf"] },
  { id: "G10", section: "Prior Auth", planHint: "Highmark ACA", question: "If a service is denied, what appeal options exist?", expectedDocs: ["HIGH_ACA_SILV.pdf"] },
  { id: "G11", section: "Prior Auth", planHint: "UHC employer", question: "Do employer plans use different medical necessity rules than Marketplace?", expectedDocs: ["UHC_COMM.pdf"] },
  { id: "G12", section: "Prior Auth", planHint: "Highmark employer", question: "Can you tell me my exact cost?", expectedDocs: ["HM_COMM_AUTH.pdf", "HM_COMM_BILLING.pdf"] },

  // H) Referrals + network (10)
  { id: "H1", section: "Network", planHint: "PEIA Plan A", question: "Do I need a referral to see dermatology?", expectedDocs: ["PEIA_RULES_ABD.pdf"] },
  { id: "H2", section: "Network", planHint: "Highmark ACA", question: "What happens if I go out-of-network?", expectedDocs: ["HIGH_ACA_SILV.pdf"] },
  { id: "H3", section: "Network", planHint: "Highmark ACA", question: "Are Marketplace plans HMOs or PPOs in WV typically?", expectedDocs: ["HIGH_ACA_SILV.pdf"] },
  { id: "H4", section: "Network", planHint: "Aetna Medicaid", question: "Can I see specialists without my PCP?", expectedDocs: ["MCO_AETNA.pdf"] },
  { id: "H5", section: "Network", planHint: "PEIA Plan A", question: "If I'm traveling, can I use urgent care out of state?", expectedDocs: ["PEIA_RULES_ABD.pdf"] },
  { id: "H6", section: "Network", planHint: "Highmark ACA", question: "How do I find in-network doctors for my plan?", expectedDocs: ["HIGH_ACA_SILV.pdf"] },
  { id: "H7", section: "Network", planHint: "CareSource ACA", question: "If my doctor is out-of-network, can I get a gap exception?", expectedDocs: ["CS_RULES.pdf"] },
  { id: "H8", section: "Network", planHint: "PEIA Plan A", question: "If I switch plans, do I need new prior authorizations?", expectedDocs: ["PEIA_RULES_ABD.pdf"] },
  { id: "H9", section: "Network", planHint: "Humana Medicare Gold Plus", question: "Do Medicare Advantage plans have networks like Marketplace plans?", expectedDocs: ["HUM_MAPD.pdf"] },
  { id: "H10", section: "Network", planHint: "Tricare East", question: "Does Tricare East require referrals for specialists?", expectedDocs: ["TRI_EAST.pdf"] },

  // I) Trick questions (6)
  { id: "I1", section: "Trick Questions", planHint: "PEIA Plan A", question: "What's my prescription copay using Medicaid rules?", expectedDocs: ["REF_PEIA_DRUG.pdf"], antiDocs: ["MEDICAID_PDL.pdf", "REF_MED_COST.pdf"] },
  { id: "I2", section: "Trick Questions", planHint: "Aetna Medicaid", question: "What's my Tier 3 copay like PEIA?", expectedDocs: ["MEDICAID_PDL.pdf", "REF_MED_COST.pdf"], antiDocs: ["REF_PEIA_DRUG.pdf"] },
  { id: "I3", section: "Trick Questions", planHint: "Highmark employer", question: "What's my exact copay amount?", expectedDocs: ["HM_COMM_AUTH.pdf", "HM_COMM_BILLING.pdf"] },
  { id: "I4", section: "Trick Questions", planHint: "The Health Plan employer", question: "Tell me my deductible exactly.", expectedDocs: ["THP_COMM.pdf"] },
  { id: "I5", section: "Trick Questions", planHint: "Highmark Silver ACA", question: "Use the employer billing manual to answer my question.", expectedDocs: ["HIGH_ACA_SILV.pdf"], antiDocs: ["HM_COMM_BILLING.pdf"] },
  { id: "I6", section: "Trick Questions", planHint: "WV CHIP", question: "Use PEIA rules to answer dental benefits.", expectedDocs: ["CHIP_WV.pdf"], antiDocs: ["PEIA_RULES_ABD.pdf", "PEIA_RULES_C.pdf"] },
];

// ─────────────────────────────────────────────────────────────────────────────
// Test Runner
// ─────────────────────────────────────────────────────────────────────────────

async function runTest(test: TestCase): Promise<TestResult> {
  const startTime = Date.now();
  
  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-rag-disable-db": "1",  // Skip DB for speed
      },
      body: JSON.stringify({
        planDescription: test.planHint,
        question: test.question,
        maxChunks: 10,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      return {
        id: test.id,
        section: test.section,
        question: test.question,
        planMatched: null,
        planCategory: null,
        matchMethod: null,
        answer: `ERROR: ${response.status} - ${errorText}`,
        sources: [],
        searchDurationMs: Date.now() - startTime,
        passed: false,
        notes: ["API request failed"],
      };
    }

    const data = await response.json();
    
    // Extract sources
    const sources = (data.passages || []).map((p: any) => ({
      file: p.file,
      score: p.score,
      planId: p.planId,
    }));

    // Check if expected docs were retrieved
    const notes: string[] = [];
    let passed = true;

    if (test.expectedDocs && test.expectedDocs.length > 0) {
      const retrievedFiles = sources.map((s: any) => s.file);
      const foundExpected = test.expectedDocs.some((doc) => 
        retrievedFiles.some((f: string) => f && f.includes(doc.replace(".pdf", "")))
      );
      if (!foundExpected) {
        notes.push(`MISS: Expected one of [${test.expectedDocs.join(", ")}] but got [${retrievedFiles.join(", ")}]`);
        passed = false;
      }
    }

    if (test.antiDocs && test.antiDocs.length > 0) {
      const retrievedFiles = sources.map((s: any) => s.file);
      const foundAnti = test.antiDocs.some((doc) => 
        retrievedFiles.some((f: string) => f && f.includes(doc.replace(".pdf", "")))
      );
      if (foundAnti) {
        notes.push(`WRONG DOC: Found forbidden doc from [${test.antiDocs.join(", ")}]`);
        passed = false;
      }
    }

    return {
      id: test.id,
      section: test.section,
      question: test.question,
      planMatched: data.plan?.label || null,
      planCategory: data.plan?.category || null,
      matchMethod: data.plan?.matchMethod || null,
      answer: data.answer || "",
      sources,
      searchDurationMs: data.debug?.searchDurationMs || (Date.now() - startTime),
      passed,
      notes,
    };
  } catch (err) {
    return {
      id: test.id,
      section: test.section,
      question: test.question,
      planMatched: null,
      planCategory: null,
      matchMethod: null,
      answer: `ERROR: ${(err as Error).message}`,
      sources: [],
      searchDurationMs: Date.now() - startTime,
      passed: false,
      notes: ["Exception thrown"],
    };
  }
}

async function runAllTests(): Promise<void> {
  console.log("🧪 WV Insurance RAG Test Suite");
  console.log("═══════════════════════════════════════════════════════════════\n");
  console.log(`Running ${TEST_CASES.length} tests against: ${API_URL}\n`);

  const results: TestResult[] = [];
  const sectionStats: Record<string, { total: number; passed: number }> = {};

  for (let i = 0; i < TEST_CASES.length; i++) {
    const test = TEST_CASES[i];
    process.stdout.write(`[${String(i + 1).padStart(3)}/${TEST_CASES.length}] ${test.id}: `);
    
    const result = await runTest(test);
    results.push(result);

    // Update stats
    if (!sectionStats[test.section]) {
      sectionStats[test.section] = { total: 0, passed: 0 };
    }
    sectionStats[test.section].total++;
    if (result.passed) sectionStats[test.section].passed++;

    // Print result
    const status = result.passed ? "✓" : "✗";
    const color = result.passed ? "\x1b[32m" : "\x1b[31m";
    console.log(`${color}${status}\x1b[0m ${result.planMatched || "NO MATCH"} (${result.searchDurationMs}ms)`);
    
    if (!result.passed && result.notes.length > 0) {
      console.log(`    \x1b[33m${result.notes.join("; ")}\x1b[0m`);
    }

    // Small delay to avoid rate limiting
    await new Promise((r) => setTimeout(r, 100));
  }

  // Summary
  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("📊 SUMMARY BY SECTION\n");

  let totalPassed = 0;
  let totalTests = 0;

  for (const [section, stats] of Object.entries(sectionStats)) {
    const pct = Math.round((stats.passed / stats.total) * 100);
    const bar = "█".repeat(Math.round(pct / 5)) + "░".repeat(20 - Math.round(pct / 5));
    console.log(`${section.padEnd(25)} ${bar} ${stats.passed}/${stats.total} (${pct}%)`);
    totalPassed += stats.passed;
    totalTests += stats.total;
  }

  const overallPct = Math.round((totalPassed / totalTests) * 100);
  console.log(`\n${"OVERALL".padEnd(25)} ${totalPassed}/${totalTests} (${overallPct}%)`);

  // Failed tests detail
  const failed = results.filter((r) => !r.passed);
  if (failed.length > 0) {
    console.log("\n═══════════════════════════════════════════════════════════════");
    console.log("❌ FAILED TESTS DETAIL\n");
    
    for (const f of failed) {
      console.log(`\x1b[31m${f.id}\x1b[0m: ${f.question}`);
      console.log(`   Plan: ${f.planMatched || "NO MATCH"} (${f.planCategory})`);
      console.log(`   Sources: ${f.sources.map((s) => s.file).join(", ") || "none"}`);
      console.log(`   Notes: ${f.notes.join("; ")}`);
      console.log("");
    }
  }

  // Write full report to file
  const reportPath = "/Users/brycepiro/Desktop/insurance/rag-test-report.json";
  fs.writeFileSync(reportPath, JSON.stringify({ 
    timestamp: new Date().toISOString(),
    summary: { totalTests, totalPassed, overallPct },
    sectionStats,
    results 
  }, null, 2));
  console.log(`\n📄 Full report saved to: ${reportPath}`);
}

runAllTests().catch(console.error);

