import {
  app,
  HttpRequest,
  HttpResponseInit,
  InvocationContext,
} from "@azure/functions";
import { getPool } from "../lib/db";

/**
 * Health Check Endpoint
 *
 * GET /health
 *
 * Returns service status and database connectivity.
 */
export async function health(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  const startTime = Date.now();

  let dbStatus = "unknown";
  let dbLatencyMs = 0;

  try {
    const dbStart = Date.now();
    const pool = getPool();
    const client = await pool.connect();
    await client.query("SELECT 1");
    client.release();
    dbLatencyMs = Date.now() - dbStart;
    dbStatus = "healthy";
  } catch (err: any) {
    dbStatus = "unhealthy";
    context.error(`[health] Database check failed: ${err?.message ?? err}`);
  }

  const response = {
    status: dbStatus === "healthy" ? "healthy" : "degraded",
    service: "routing-api",
    version: process.env.npm_package_version ?? "0.1.0",
    timestamp: new Date().toISOString(),
    checks: {
      database: {
        status: dbStatus,
        latencyMs: dbLatencyMs,
      },
    },
    uptime: process.uptime(),
    totalTimeMs: Date.now() - startTime,
  };

  return {
    status: dbStatus === "healthy" ? 200 : 503,
    jsonBody: response,
  };
}

app.http("health", {
  methods: ["GET"],
  authLevel: "anonymous",
  route: "health",
  handler: health,
});

