import { prisma } from "@/lib/db";

/**
 * Tabla de muestras de ejecución.
 *
 * En Vercel la crea la migración del build. La app de escritorio conserva su
 * SQLite entre versiones, así que se crea aquí si falta. Es idempotente.
 */
const TABLE = `CREATE TABLE IF NOT EXISTS "ExecutionSample" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "deploymentId" TEXT NOT NULL DEFAULT '',
  "versionId" TEXT NOT NULL DEFAULT '',
  "symbol" TEXT NOT NULL,
  "mode" TEXT NOT NULL DEFAULT 'live',
  "action" TEXT NOT NULL,
  "side" TEXT NOT NULL DEFAULT '',
  "ticket" TEXT NOT NULL DEFAULT '',
  "requestedPrice" REAL NOT NULL DEFAULT 0,
  "filledPrice" REAL NOT NULL DEFAULT 0,
  "volume" REAL NOT NULL DEFAULT 0,
  "spread" REAL NOT NULL DEFAULT 0,
  "spreadPct" REAL NOT NULL DEFAULT 0,
  "slippagePct" REAL NOT NULL DEFAULT 0,
  "latencyMs" INTEGER NOT NULL DEFAULT 0,
  "retcode" INTEGER NOT NULL DEFAULT 0,
  "ok" BOOLEAN NOT NULL DEFAULT true,
  "reason" TEXT NOT NULL DEFAULT '',
  "session" TEXT NOT NULL DEFAULT '',
  "requestedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ExecutionSample_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
)`;

const INDEXES = [
  `CREATE INDEX IF NOT EXISTS "ExecutionSample_userId_requestedAt_idx" ON "ExecutionSample"("userId", "requestedAt")`,
  `CREATE INDEX IF NOT EXISTS "ExecutionSample_deploymentId_requestedAt_idx" ON "ExecutionSample"("deploymentId", "requestedAt")`,
  `CREATE INDEX IF NOT EXISTS "ExecutionSample_userId_symbol_requestedAt_idx" ON "ExecutionSample"("userId", "symbol", "requestedAt")`,
];

let ensured = false;

export async function ensureExecutionSchema(): Promise<void> {
  if (ensured) return;
  if (!(process.env.DATABASE_URL ?? "").startsWith("file:")) {
    ensured = true;
    return;
  }
  await prisma.$executeRawUnsafe(TABLE);
  for (const index of INDEXES) {
    await prisma.$executeRawUnsafe(index);
  }
  ensured = true;
}
