import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { serverEnv } from "@/lib/env";

// Retry rules. A retry is only safe when the statement cannot have run twice:
// - read operations are idempotent, so any transient connection error may be retried;
// - everything else (create/update/delete/upsert/raw/...) is retried ONLY for errors raised while
//   the connection was still being established, i.e. before the statement was sent. A reset or
//   timeout mid-query may have committed already, so it is surfaced instead of replayed.
const TRANSIENT = /timeout|ECONNRESET|ETIMEDOUT|ConnectionClosed|Connection terminated|P1001|P1017/i;
const NEVER_SENT = /timeout exceeded when trying to connect|Connection terminated due to connection timeout|P1001/i;
const READ_OPS = new Set(["findUnique", "findUniqueOrThrow", "findFirst", "findFirstOrThrow", "findMany", "count", "aggregate", "groupBy"]);
// Neon scale-to-zero wakes in ~10-25 s, and a fresh connection occasionally stalls outright (a good connect takes ~3.5 s from here).
// A 7 s connect timeout abandons a stalled attempt early and each timed-out attempt nudges the compute awake, so up to 5 attempts
// (~35 s worst case) ride out a cold start. Warm requests never reach a retry, so normal latency is unchanged; only failures wait longer.
const MAX_ATTEMPTS = 5;

function createClient() {
  const adapter = new PrismaPg({
    connectionString: serverEnv().DATABASE_URL,
    // Neon's pooler and scale-to-zero compute can drop idle sockets or be slow to accept
    // a new one: recycle idle connections early, fail fast, and retry (below).
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 7_000,
    keepAlive: true,
    max: 5,
  });
  // maxWait: the default 2 s to start an interactive transaction is shorter than a fresh Neon connection (~3.5 s), which made autosave fail intermittently.
  return new PrismaClient({ adapter, transactionOptions: { maxWait: 15_000, timeout: 20_000 } }).$extends({
    query: {
      async $allOperations({ operation, args, query }) {
        for (let attempt = 1; ; attempt++) {
          try {
            return await query(args);
          } catch (error) {
            const text = error instanceof Error ? `${error.name} ${error.message} ${(error as { code?: string }).code ?? ""}` : "";
            const retryable = READ_OPS.has(operation) ? TRANSIENT.test(text) : NEVER_SENT.test(text);
            if (attempt >= MAX_ATTEMPTS || !retryable) throw error;
          }
        }
      },
    },
  });
}

const globalForPrisma = globalThis as unknown as { prisma?: ReturnType<typeof createClient> };

export const db = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
