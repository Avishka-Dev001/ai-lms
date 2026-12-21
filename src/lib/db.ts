import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { serverEnv } from "@/lib/env";
import { SUPABASE_CA } from "@/lib/supabase-ca";

/**
 * Supabase (Mumbai) through the transaction pooler (port 6543, Supavisor):
 * - node-postgres sends unnamed statements, so it works with transaction-mode pooling (no prepared-statement setup needed);
 * - TLS is verified against the Supabase CA; local Postgres without TLS is still accepted for development;
 * - a small pool per instance, because the pooler multiplexes many client connections onto few database ones.
 */
function createClient() {
  const connectionString = serverEnv().DATABASE_URL;
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(connectionString);
  const adapter = new PrismaPg({
    connectionString,
    ssl: local ? false : { ca: SUPABASE_CA, rejectUnauthorized: true },
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });
  return new PrismaClient({ adapter, transactionOptions: { maxWait: 5_000, timeout: 15_000 } });
}

const globalForPrisma = globalThis as unknown as { prisma?: ReturnType<typeof createClient> };

export const db = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
