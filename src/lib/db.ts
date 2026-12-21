import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { serverEnv } from "@/lib/env";

const TRANSIENT = /timeout|ECONNRESET|ETIMEDOUT|ConnectionClosed|Connection terminated|P1001|P1017/i;
const MAX_ATTEMPTS = 3;

function createClient() {
  const adapter = new PrismaPg({
    connectionString: serverEnv().DATABASE_URL,
    // Neon's pooler and scale-to-zero compute can drop idle sockets or be slow to accept
    // a new one: recycle idle connections early, fail fast, and retry (below).
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 8_000,
    keepAlive: true,
    max: 5,
  });
  return new PrismaClient({ adapter }).$extends({
    query: {
      async $allOperations({ args, query }) {
        for (let attempt = 1; ; attempt++) {
          try {
            return await query(args);
          } catch (error) {
            const text = error instanceof Error ? `${error.name} ${error.message} ${(error as { code?: string }).code ?? ""}` : "";
            if (attempt >= MAX_ATTEMPTS || !TRANSIENT.test(text)) throw error;
          }
        }
      },
    },
  });
}

const globalForPrisma = globalThis as unknown as { prisma?: ReturnType<typeof createClient> };

export const db = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
