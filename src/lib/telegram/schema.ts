import { prisma } from "@/lib/db";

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
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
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
  ensured = true;
}
