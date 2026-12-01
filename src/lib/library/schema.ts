import { prisma } from "@/lib/db";
import { sqlIdentifier } from "@/lib/db-sql";

/**
 * Esquema de la biblioteca pública.
 *
 * En Vercel lo aplican las migraciones. La app de escritorio conserva su
 * SQLite entre versiones, así que añadimos aquí las columnas que falten sin
 * tocar los datos existentes.
 */
const SHARE_COLUMNS: Array<{ name: string; ddl: string }> = [
  { name: "updatedAt", ddl: "DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP" },
  { name: "isPublic", ddl: "BOOLEAN NOT NULL DEFAULT false" },
  { name: "title", ddl: "TEXT NOT NULL DEFAULT ''" },
  { name: "summary", ddl: "TEXT NOT NULL DEFAULT ''" },
  { name: "tags", ddl: "TEXT NOT NULL DEFAULT ''" },
  { name: "publishedAt", ddl: "DATETIME" },
  { name: "views", ddl: "INTEGER NOT NULL DEFAULT 0" },
  { name: "clones", ddl: "INTEGER NOT NULL DEFAULT 0" },
  { name: "netProfitPct", ddl: "REAL NOT NULL DEFAULT 0" },
  { name: "maxDrawdownPct", ddl: "REAL NOT NULL DEFAULT 0" },
  { name: "totalTrades", ddl: "INTEGER NOT NULL DEFAULT 0" },
  { name: "winRatePct", ddl: "REAL NOT NULL DEFAULT 0" },
  { name: "sharpe", ddl: "REAL" },
  { name: "score", ddl: "REAL NOT NULL DEFAULT 0" },
];

async function addMissingColumns(
  table: string,
  columns: Array<{ name: string; ddl: string }>,
): Promise<void> {
  const safeTable = sqlIdentifier(table);
  const found = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name = '${safeTable}'`,
  );
  if (found.length === 0) return;

  const existing = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
    `PRAGMA table_info("${safeTable}")`,
  );
  const names = new Set(existing.map((column) => column.name));
  for (const column of columns) {
    if (names.has(column.name)) continue;
    try {
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "${safeTable}" ADD COLUMN "${sqlIdentifier(column.name)}" ${column.ddl}`,
      );
    } catch (error) {
      if (!/duplicate column name/i.test(String(error))) throw error;
    }
  }
}

let ensured = false;

export async function ensurePublicLibrarySchema(): Promise<void> {
  if (ensured) return;
  if (!(process.env.DATABASE_URL ?? "").startsWith("file:")) {
    ensured = true;
    return;
  }

  await addMissingColumns("User", [
    { name: "bio", ddl: "TEXT NOT NULL DEFAULT ''" },
  ]);
  await addMissingColumns("StrategyShare", SHARE_COLUMNS);

  const indexes = [
    `CREATE INDEX IF NOT EXISTS "StrategyShare_isPublic_publishedAt_idx" ON "StrategyShare"("isPublic", "publishedAt")`,
    `CREATE INDEX IF NOT EXISTS "StrategyShare_isPublic_score_idx" ON "StrategyShare"("isPublic", "score")`,
  ];
  for (const index of indexes) {
    await prisma.$executeRawUnsafe(index);
  }

  ensured = true;
}
