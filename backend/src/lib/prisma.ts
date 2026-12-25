import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "../generated/prisma/client.js";
import { env } from "../config/env.js";

let pool: Pool | null = null;
let client: PrismaClient | null = null;

/**
 * Returns the lazily initialized singleton PrismaClient backed by a pg Pool.
 * Lazy initialization keeps module-level imports (like health endpoint tests) database-free.
 */
export function getPrisma(): PrismaClient {
  if (client) {
    return client;
  }

  const connectionString = env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured");
  }

  pool = new Pool({ connectionString });
  const adapter = new PrismaPg(pool);
  client = new PrismaClient({ adapter });
  return client;
}

/**
 * Gracefully closes the Prisma client and underlying PostgreSQL connection pool.
 */
export async function disconnectPrisma(): Promise<void> {
  if (client) {
    await client.$disconnect();
    client = null;
  }
  if (pool) {
    await pool.end();
    pool = null;
  }
}
