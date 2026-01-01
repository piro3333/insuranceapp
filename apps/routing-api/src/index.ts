/**
 * Routing API - Azure Functions Entry Point
 *
 * This service provides routing resolution for the OpenScope platform.
 * It determines the appropriate care destination based on:
 * - Tenant configuration
 * - Symptom bucket
 * - ZIP code
 * - Emergency status
 *
 * Endpoints:
 * - POST /routing/resolve - Resolve routing for a given context
 * - POST /routing/simulate - Simulate routing with full explanation
 * - GET /health - Health check
 */

// Function handlers are auto-registered via their module exports
export * from "./functions/resolve";
export * from "./functions/simulate";
export * from "./functions/health";

