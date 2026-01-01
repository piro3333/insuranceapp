import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "@openscope/db/schema";

/**
 * Database connection for the routing API.
 *
 * Uses a connection pool for efficient connection reuse
 * across Azure Functions invocations.
 */

let pool: Pool | null = null;

export function getPool(): Pool {
  if (pool) return pool;

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL environment variable is required");
  }

  pool = new Pool({
    connectionString: databaseUrl,
    connectionTimeoutMillis: Number(process.env.PG_CONNECT_TIMEOUT_MS ?? 5000),
    idleTimeoutMillis: Number(process.env.PG_IDLE_TIMEOUT_MS ?? 10000),
    max: Number(process.env.PG_POOL_MAX ?? 5),
    ssl:
      process.env.PG_SSL === "false"
        ? false
        : { rejectUnauthorized: process.env.PG_SSL_REJECT_UNAUTHORIZED !== "false" },
  });

  pool.on("error", (err) => {
    console.error("[routing-api] Pool error:", err.message);
  });

  return pool;
}

export function getDb() {
  return drizzle(getPool(), { schema });
}

export type Database = ReturnType<typeof getDb>;

