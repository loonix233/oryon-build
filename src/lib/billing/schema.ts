import { prisma } from "@/lib/db";

/**
 * Tablas de billing y cuotas.
 *
 * En Vercel las crean las migraciones. La app de escritorio conserva su SQLite
 * entre versiones, así que aquí se crean si faltan. Es idempotente.
 */
const TABLES = [
  `CREATE TABLE IF NOT EXISTS "Subscription" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "plan" TEXT NOT NULL DEFAULT 'free',
    "status" TEXT NOT NULL DEFAULT 'active',
    "stripeCustomerId" TEXT NOT NULL DEFAULT '',
    "stripeSubscriptionId" TEXT NOT NULL DEFAULT '',
    "currentPeriodEnd" DATETIME,
    "termsAcceptedAt" DATETIME,
    "termsVersion" TEXT NOT NULL DEFAULT '',
    "withdrawalWaiverAt" DATETIME,
    "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Subscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "Subscription_userId_key" ON "Subscription"("userId")`,
  `CREATE INDEX IF NOT EXISTS "Subscription_stripeSubscriptionId_idx" ON "Subscription"("stripeSubscriptionId")`,
  `CREATE TABLE IF NOT EXISTS "UsageEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "amount" INTEGER NOT NULL DEFAULT 1,
    "metadata" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "UsageEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS "UsageEvent_userId_kind_createdAt_idx" ON "UsageEvent"("userId", "kind", "createdAt")`,
  `CREATE TABLE IF NOT EXISTS "WaitlistEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT '',
    "plan" TEXT NOT NULL DEFAULT 'pro',
    "message" TEXT NOT NULL DEFAULT '',
    "source" TEXT NOT NULL DEFAULT 'precios',
    "userId" TEXT,
    "consentAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "WaitlistEntry_email_plan_key" ON "WaitlistEntry"("email", "plan")`,
  `CREATE INDEX IF NOT EXISTS "WaitlistEntry_plan_createdAt_idx" ON "WaitlistEntry"("plan", "createdAt")`,
  `CREATE TABLE IF NOT EXISTS "TeamMember" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ownerId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "userId" TEXT,
    "token" TEXT NOT NULL,
    "acceptedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TeamMember_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TeamMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "TeamMember_token_key" ON "TeamMember"("token")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "TeamMember_ownerId_email_key" ON "TeamMember"("ownerId", "email")`,
  `CREATE INDEX IF NOT EXISTS "TeamMember_userId_idx" ON "TeamMember"("userId")`,
];

let ensured = false;

export async function ensureBillingSchema(): Promise<void> {
  if (ensured) return;
  if (!(process.env.DATABASE_URL ?? "").startsWith("file:")) {
    ensured = true;
    return;
  }
  for (const statement of TABLES) {
    await prisma.$executeRawUnsafe(statement);
  }

  // Bases de escritorio creadas antes del consentimiento de pago.
  const columns = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
    `PRAGMA table_info("Subscription")`,
  );
  const existing = new Set(columns.map((column) => column.name));
  const additions: Array<[string, string]> = [
    ["termsAcceptedAt", "DATETIME"],
    ["termsVersion", "TEXT NOT NULL DEFAULT ''"],
    ["withdrawalWaiverAt", "DATETIME"],
    ["cancelAtPeriodEnd", "BOOLEAN NOT NULL DEFAULT false"],
  ];
  for (const [name, type] of additions) {
    if (!existing.has(name)) {
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "Subscription" ADD COLUMN "${name}" ${type}`,
      );
    }
  }

  const waitlistColumns = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
    `PRAGMA table_info("WaitlistEntry")`,
  );
  if (!waitlistColumns.some((column) => column.name === "consentAt")) {
    await prisma.$executeRawUnsafe(
      `ALTER TABLE "WaitlistEntry" ADD COLUMN "consentAt" DATETIME`,
    );
  }

  // Clave idempotente de consumo (bases de escritorio anteriores).
  const usageColumns = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
    `PRAGMA table_info("UsageEvent")`,
  );
  if (!usageColumns.some((column) => column.name === "eventKey")) {
    await prisma.$executeRawUnsafe(
      `ALTER TABLE "UsageEvent" ADD COLUMN "eventKey" TEXT`,
    );
  }
  await prisma.$executeRawUnsafe(
    `CREATE UNIQUE INDEX IF NOT EXISTS "UsageEvent_eventKey_key" ON "UsageEvent"("eventKey")`,
  );

  ensured = true;
}
