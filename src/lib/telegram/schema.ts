import { prisma } from "@/lib/db";
import { sqlIdentifier } from "@/lib/db-sql";

/**
 * Tablas del apartado de Telegram.
 *
 * En Vercel las crea el `db push` del build. La base de escritorio ya existe en
 * `%APPDATA%/Oryon`, así que aquí se crean si faltan. Es idempotente.
 */
const TABLES = [
  `CREATE TABLE IF NOT EXISTS "TelegramAccount" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "apiId" INTEGER NOT NULL DEFAULT 0,
    "apiHash" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'disconnected',
    "username" TEXT NOT NULL DEFAULT '',
    "lastError" TEXT NOT NULL DEFAULT '',
    "lastSeenAt" DATETIME,
    "mode" TEXT NOT NULL DEFAULT 'user',
    "botId" TEXT NOT NULL DEFAULT '',
    "botUsername" TEXT NOT NULL DEFAULT '',
    "botReadsAll" BOOLEAN NOT NULL DEFAULT false,
    "botOffset" INTEGER NOT NULL DEFAULT 0,
    "signalRetentionDays" INTEGER NOT NULL DEFAULT 7,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "autoExecuteEnabled" BOOLEAN NOT NULL DEFAULT false,
    "autoExecuteMinConfidence" REAL NOT NULL DEFAULT 0.5,
    "autoExecuteRiskPct" REAL NOT NULL DEFAULT 1,
    "autoExecuteSizeMode" TEXT NOT NULL DEFAULT 'risk',
    "autoExecuteLots" REAL NOT NULL DEFAULT 0.01,
    "autoExecuteMoney" REAL NOT NULL DEFAULT 50,
    "autoExecuteMaxPositions" INTEGER NOT NULL DEFAULT 3,
    "autoExecuteAllowReal" BOOLEAN NOT NULL DEFAULT false,
    "autoTakeProfitEnabled" BOOLEAN NOT NULL DEFAULT false,
    "autoTakeProfitRr" REAL NOT NULL DEFAULT 1.5,
    CONSTRAINT "TelegramAccount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "TelegramAccount_userId_key" ON "TelegramAccount"("userId")`,
  `CREATE TABLE IF NOT EXISTS "TelegramSender" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "chatRef" TEXT NOT NULL DEFAULT '',
    "senderId" TEXT NOT NULL DEFAULT '',
    "username" TEXT NOT NULL DEFAULT '',
    "name" TEXT NOT NULL DEFAULT '',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TelegramSender_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "TelegramSender_userId_chatRef_senderId_key" ON "TelegramSender"("userId", "chatRef", "senderId")`,
  `CREATE TABLE IF NOT EXISTS "TelegramChannel" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "ref" TEXT NOT NULL,
    "chatId" TEXT NOT NULL DEFAULT '',
    "title" TEXT NOT NULL DEFAULT '',
    "username" TEXT NOT NULL DEFAULT '',
    "lastMessageId" INTEGER NOT NULL DEFAULT 0,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "lastCheckedAt" DATETIME,
    "lastError" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TelegramChannel_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "TelegramChannel_userId_ref_key" ON "TelegramChannel"("userId", "ref")`,
  `CREATE INDEX IF NOT EXISTS "TelegramChannel_userId_enabled_idx" ON "TelegramChannel"("userId", "enabled")`,
  `CREATE TABLE IF NOT EXISTS "TelegramChat" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "chatId" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "kind" TEXT NOT NULL DEFAULT 'canal',
    "username" TEXT NOT NULL DEFAULT '',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TelegramChat_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "TelegramChat_userId_chatId_key" ON "TelegramChat"("userId", "chatId")`,
  `CREATE INDEX IF NOT EXISTS "TelegramChat_userId_enabled_idx" ON "TelegramChat"("userId", "enabled")`,
  `CREATE TABLE IF NOT EXISTS "Signal" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "chatId" TEXT NOT NULL DEFAULT '',
    "chatTitle" TEXT NOT NULL DEFAULT '',
    "messageId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL DEFAULT '',
    "senderName" TEXT NOT NULL DEFAULT '',
    "text" TEXT NOT NULL DEFAULT '',
    "hasPhoto" BOOLEAN NOT NULL DEFAULT false,
    "action" TEXT NOT NULL DEFAULT 'none',
    "symbol" TEXT NOT NULL DEFAULT '',
    "side" TEXT NOT NULL DEFAULT '',
    "entry" REAL,
    "sl" REAL,
    "tp" REAL,
    "confidence" REAL NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'received',
    "reason" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Signal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "Signal_userId_chatId_messageId_key" ON "Signal"("userId", "chatId", "messageId")`,
  `CREATE INDEX IF NOT EXISTS "Signal_userId_createdAt_idx" ON "Signal"("userId", "createdAt")`,
];

/**
 * Columnas añadidas después de que la tabla ya existiera en los PCs de los
 * clientes. `CREATE TABLE IF NOT EXISTS` no modifica una tabla que ya está
 * creada, así que sin esto Prisma falla al leer los campos nuevos ("The column
 * main.TelegramAccount.autoExecuteEnabled does not exist").
 */
const MISSING_COLUMNS: Array<{
  table: string;
  columns: Array<{ name: string; ddl: string }>;
}> = [
  {
    table: "TelegramAccount",
    columns: [
      { name: "autoExecuteEnabled", ddl: "BOOLEAN NOT NULL DEFAULT false" },
      { name: "autoExecuteMinConfidence", ddl: "REAL NOT NULL DEFAULT 0.5" },
      { name: "autoExecuteRiskPct", ddl: "REAL NOT NULL DEFAULT 1" },
      { name: "autoExecuteSizeMode", ddl: "TEXT NOT NULL DEFAULT 'risk'" },
      { name: "autoExecuteLots", ddl: "REAL NOT NULL DEFAULT 0.01" },
      { name: "autoExecuteMoney", ddl: "REAL NOT NULL DEFAULT 50" },
      { name: "autoExecuteMaxPositions", ddl: "INTEGER NOT NULL DEFAULT 3" },
      { name: "autoExecuteAllowReal", ddl: "BOOLEAN NOT NULL DEFAULT false" },
      { name: "autoTakeProfitEnabled", ddl: "BOOLEAN NOT NULL DEFAULT false" },
      { name: "autoTakeProfitRr", ddl: "REAL NOT NULL DEFAULT 1.5" },
      { name: "mode", ddl: "TEXT NOT NULL DEFAULT 'user'" },
      { name: "botId", ddl: "TEXT NOT NULL DEFAULT ''" },
      { name: "botUsername", ddl: "TEXT NOT NULL DEFAULT ''" },
      { name: "botReadsAll", ddl: "BOOLEAN NOT NULL DEFAULT false" },
      { name: "botOffset", ddl: "INTEGER NOT NULL DEFAULT 0" },
      { name: "signalRetentionDays", ddl: "INTEGER NOT NULL DEFAULT 7" },
    ],
  },
];

async function addMissingColumns(
  table: string,
  columns: Array<{ name: string; ddl: string }>,
): Promise<void> {
  const safeTable = sqlIdentifier(table);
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
      // Otra petición pudo añadirla al mismo tiempo: no es un problema.
      if (!/duplicate column name/i.test(String(error))) throw error;
    }
  }
}

let ensured = false;

export async function ensureTelegramSchema(): Promise<void> {
  if (ensured) return;
  if (!(process.env.DATABASE_URL ?? "").startsWith("file:")) {
    // Postgres: lo crea `prisma db push` en el build.
    ensured = true;
    return;
  }
  for (const statement of TABLES) {
    await prisma.$executeRawUnsafe(statement);
  }
  for (const { table, columns } of MISSING_COLUMNS) {
    await addMissingColumns(table, columns);
  }
  ensured = true;
}
