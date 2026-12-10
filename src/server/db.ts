import { env } from "~/env";
import { PrismaClient } from "../../generated/prisma";

/**
 * Neon (and other serverless Postgres) choke when every Next worker opens
 * ~num_cpus*2+1 connections. Cap the pool and mark the Neon pooler URL for
 * Prisma so we do not open transactions PgBouncer cannot hold.
 */
function datasourceUrl(raw: string) {
  const url = new URL(raw);
  if (!url.searchParams.has("connection_limit")) {
    url.searchParams.set(
      "connection_limit",
      env.NODE_ENV === "production" ? "5" : "3",
    );
  }
  if (!url.searchParams.has("pool_timeout")) {
    url.searchParams.set("pool_timeout", "20");
  }
  if (
    url.hostname.includes("-pooler.") &&
    !url.searchParams.has("pgbouncer")
  ) {
    url.searchParams.set("pgbouncer", "true");
  }
  return url.toString();
}

const createPrismaClient = () =>
  new PrismaClient({
    datasources: {
      db: { url: datasourceUrl(env.DATABASE_URL) },
    },
    log:
      env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  });

const globalForPrisma = globalThis as unknown as {
  prisma: ReturnType<typeof createPrismaClient> | undefined;
};

export const db = globalForPrisma.prisma ?? createPrismaClient();

if (env.NODE_ENV !== "production") globalForPrisma.prisma = db;
