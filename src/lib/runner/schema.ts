import { prisma } from "@/lib/db";

/**
 * Columnas nuevas del emparejamiento.
 *
 * En Vercel el `db push` del build crea el esquema entero. La app de escritorio
 * ya tiene una base creada en `%APPDATA%/Oryon`: al actualizar la app no se
 * vuelve a copiar la plantilla, así que añadimos aquí las columnas que falten.
 * Es idempotente y solo toca SQLite.
 */
const COLUMNS: Array<[string, string]> = [
  ["runnerTokenHash", `ALTER TABLE "User" ADD COLUMN "runnerTokenHash" TEXT NOT NULL DEFAULT ''`],
  ["pairingCodeHash", `ALTER TABLE "User" ADD COLUMN "pairingCodeHash" TEXT NOT NULL DEFAULT ''`],
  ["pairingExpiresAt", `ALTER TABLE "User" ADD COLUMN "pairingExpiresAt" DATETIME`],
  ["runnerPairedAt", `ALTER TABLE "User" ADD COLUMN "runnerPairedAt" DATETIME`],
];

let ensured = false;

export async function ensureRunnerColumns(): Promise<void> {
  if (ensured) return;
  if (!(process.env.DATABASE_URL ?? "").startsWith("file:")) {
    // Postgres se actualiza en el build (`prisma db push`).
    ensured = true;
    return;
  }

  const rows = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
    'PRAGMA table_info("User")',
  );
  const existing = new Set(rows.map((row) => row.name));

  for (const [name, statement] of COLUMNS) {
    if (existing.has(name)) continue;
    await prisma.$executeRawUnsafe(statement);
  }

  ensured = true;
}
