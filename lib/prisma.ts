import { PrismaClient } from "@prisma/client";
import { PrismaLibSql } from "@prisma/adapter-libsql";
import { databaseGuardError } from "./database-guard";

const DB_URL = process.env.DATABASE_URL ?? "file:./prisma/dev.db";
const AUTH_TOKEN = process.env.TURSO_AUTH_TOKEN;

function createPrismaClient() {
  const adapter = new PrismaLibSql({
    url: DB_URL,
    ...(AUTH_TOKEN ? { authToken: AUTH_TOKEN } : {}),
  });
  return new PrismaClient({ adapter } as never);
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

// Préversion Vercel mal configurée (base de production ou base d'une autre
// branche) : aucune connexion n'est ouverte, chaque requête échoue avec le motif.
function createBlockedClient(reason: string): PrismaClient {
  console.error(`[CESAM] Base bloquée : ${reason}`);
  return new Proxy({}, {
    get(_target, property) {
      if (typeof property === "symbol" || property === "then") return undefined;
      throw new Error(`[CESAM] Base bloquée : ${reason}`);
    },
  }) as PrismaClient;
}

const guardError = databaseGuardError(process.env);

export const prisma = guardError
  ? createBlockedClient(guardError)
  : globalForPrisma.prisma ?? createPrismaClient();

if (!guardError && process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
