import { prisma } from "@/lib/db";

/**
 * Tablas de notificaciones.
 *
 * En Vercel las crea `prisma migrate deploy` durante el build. La app de
 * escritorio conserva su base SQLite entre versiones, así que aquí se crean si
 * faltan. Es idempotente y no toca datos existentes.
 */
const TABLES = [
  `CREATE TABLE IF NOT EXISTS "NotificationSetting" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "emailEnabled" BOOLEAN NOT NULL DEFAULT true,
    "emailTo" TEXT NOT NULL DEFAULT '',
    "telegramEnabled" BOOLEAN NOT NULL DEFAULT false,
    "telegramChatId" TEXT NOT NULL DEFAULT '',
    "webhookEnabled" BOOLEAN NOT NULL DEFAULT false,
    "webhookUrl" TEXT NOT NULL DEFAULT '',
    "webhookSecret" TEXT NOT NULL DEFAULT '',
    "pushEnabled" BOOLEAN NOT NULL DEFAULT true,
    "botStopped" BOOLEAN NOT NULL DEFAULT true,
    "botFailed" BOOLEAN NOT NULL DEFAULT true,
    "dailyLoss" BOOLEAN NOT NULL DEFAULT true,
    "runnerDown" BOOLEAN NOT NULL DEFAULT true,
    "signalExecuted" BOOLEAN NOT NULL DEFAULT true,
    "orderRejected" BOOLEAN NOT NULL DEFAULT true,
    "monitorAlert" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "NotificationSetting_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "NotificationSetting_userId_key" ON "NotificationSetting"("userId")`,
  `CREATE TABLE IF NOT EXISTS "PushSubscription" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "userAgent" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "PushSubscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "PushSubscription_endpoint_key" ON "PushSubscription"("endpoint")`,
  `CREATE INDEX IF NOT EXISTS "PushSubscription_userId_idx" ON "PushSubscription"("userId")`,
];

let ensured = false;

export async function ensureNotificationSchema(): Promise<void> {
  if (ensured) return;
  if (!(process.env.DATABASE_URL ?? "").startsWith("file:")) {
    // Postgres: las crea la migración del build.
    ensured = true;
    return;
  }
  for (const statement of TABLES) {
    await prisma.$executeRawUnsafe(statement);
  }

  // Bases de escritorio creadas antes del monitor: la columna no existe aún.
  const columns = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
    `PRAGMA table_info("NotificationSetting")`,
  );
  if (!columns.some((column) => column.name === "monitorAlert")) {
    await prisma.$executeRawUnsafe(
      `ALTER TABLE "NotificationSetting" ADD COLUMN "monitorAlert" BOOLEAN NOT NULL DEFAULT true`,
    );
  }

  ensured = true;
}
