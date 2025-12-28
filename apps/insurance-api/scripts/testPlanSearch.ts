/**
 * Test the plan-locked RAG search
 * 
 * Usage:
 *   npm run test:search -- "PEIA - Plan A (State Employees)" "what is my copay for a doctor visit"
 *   npm run test:search -- "peia plan a" "prescription drug coverage"
 */

import {
  searchByPlanLabel,
  searchWithFuzzyPlan,
  buildRAGContext,
  getDropdownOptions,
  getPlansGroupedByCategory,
} from "../lib/rag/planSearch";

const colors = {
  reset: "\x1b[0m",
  bright: "\x1b[1m",
  dim: "\x1b[2m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  cyan: "\x1b[36m",
};

async function main() {
  const args = process.argv.slice(2);
  
  if (args.length === 0) {
    // Show available plans
    console.log(`\n${colors.bright}${colors.blue}Available WV Plans${colors.reset}\n`);
    
    const grouped = getPlansGroupedByCategory("WV");
    for (const [category, plans] of Object.entries(grouped)) {
      console.log(`${colors.cyan}${category.toUpperCase()}${colors.reset}`);
      for (const plan of plans) {
        console.log(`  ${colors.dim}•${colors.reset} ${plan.label}`);
        console.log(`    ${colors.dim}ID: ${plan.planId}${colors.reset}`);
      }
      console.log("");
    }

    console.log(`${colors.yellow}Usage:${colors.reset}`);
    console.log(`  npm run test:search -- "<plan name>" "<question>"`);
    console.log(`  npm run test:search -- "PEIA - Plan A (State Employees)" "copay for doctor visit"`);
    console.log(`  npm run test:search -- "peia plan a" "prescription coverage"  ${colors.dim}(fuzzy match)${colors.reset}`);
    console.log("");
    return;
  }

  const [planQuery, question] = args;
  
  if (!question) {
    console.error("Please provide both a plan name and a question");
    process.exit(1);
  }

  console.log(`\n${colors.bright}${colors.blue}Plan-Locked RAG Search${colors.reset}\n`);
  console.log(`${colors.cyan}Plan query:${colors.reset} "${planQuery}"`);
  console.log(`${colors.cyan}Question:${colors.reset} "${question}"`);
  console.log("");

  try {
    // Try exact match first, then fuzzy
    let result;
    try {
      result = await searchByPlanLabel("WV", planQuery, question, { top: 5 });
      console.log(`${colors.green}✓${colors.reset} Exact match: ${result.plan.label}`);
    } catch {
      console.log(`${colors.yellow}⚠${colors.reset} No exact match, trying fuzzy...`);
      result = await searchWithFuzzyPlan("WV", planQuery, question, { top: 5 });
      console.log(`${colors.green}✓${colors.reset} Fuzzy matched: ${result.plan.label}`);
    }

    console.log(`${colors.dim}Plan ID: ${result.plan.planId}${colors.reset}`);
    console.log(`${colors.dim}Search time: ${result.searchDurationMs}ms${colors.reset}`);
    console.log("");

    // Show chunks
    console.log(`${colors.bright}Found ${result.chunks.length} relevant chunks:${colors.reset}\n`);
    
    for (let i = 0; i < result.chunks.length; i++) {
      const chunk = result.chunks[i];
      console.log(`${colors.cyan}[${i + 1}]${colors.reset} ${chunk.sourceFilename} ${colors.dim}(score: ${chunk.score.toFixed(3)})${colors.reset}`);
      const preview = chunk.content.slice(0, 200).replace(/\n/g, " ");
      console.log(`    ${colors.dim}${preview}...${colors.reset}`);
      console.log("");
    }

    // Show RAG context
    console.log(`${colors.bright}${colors.blue}RAG Context for LLM:${colors.reset}\n`);
    const context = buildRAGContext(result, 2000);
    console.log(`${colors.dim}${context.slice(0, 1500)}${context.length > 1500 ? "..." : ""}${colors.reset}`);
    console.log("");

  } catch (err) {
    console.error(`${colors.yellow}Error:${colors.reset}`, (err as Error).message);
    process.exit(1);
  }
}

main().catch(console.error);

