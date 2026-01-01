import { drizzle } from "drizzle-orm/node-postgres";
import { Pool, PoolConfig } from "pg";
import * as schema from "./schema";

/**
 * Shared database client for routing infrastructure.
 *
 * This module provides:
 * 1. A configured pg Pool with sensible defaults
 * 2. A Drizzle ORM instance with our schema
 * 3. Type-safe tenant-scoped query helpers
 */

let poolInstance: Pool | null = null;

/**
 * Get or create the shared pg Pool
 */
export function getPool(config?: PoolConfig): Pool {
  if (poolInstance) return poolInstance;

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl && !config?.connectionString) {
    throw new Error("DATABASE_URL environment variable is required");
  }

  poolInstance = new Pool({
    connectionString: databaseUrl,
    connectionTimeoutMillis: Number(process.env.PG_CONNECT_TIMEOUT_MS ?? 5000),
    idleTimeoutMillis: Number(process.env.PG_IDLE_TIMEOUT_MS ?? 10000),
    max: Number(process.env.PG_POOL_MAX ?? 10),
    ssl:
      process.env.PG_SSL === "false"
        ? false
        : { rejectUnauthorized: process.env.PG_SSL_REJECT_UNAUTHORIZED !== "false" },
    ...config,
  });

  // Log pool errors (but not connection details)
  poolInstance.on("error", (err) => {
    console.error("[db] Pool error:", err.message);
  });

  return poolInstance;
}

/**
 * Get the Drizzle ORM instance with schema
 */
export function getDb(pool?: Pool) {
  const p = pool ?? getPool();
  return drizzle(p, { schema });
}

/**
 * Type for the Drizzle DB instance
 */
export type Database = ReturnType<typeof getDb>;

/**
 * Close the pool (for graceful shutdown)
 */
export async function closePool(): Promise<void> {
  if (poolInstance) {
    await poolInstance.end();
    poolInstance = null;
  }
}

// Re-export schema for convenience
export * from "./schema";

