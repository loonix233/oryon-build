/**
 * Actualiza una base SQLite de escritorio creada por una versión anterior.
 *
 * La app no lleva el CLI de Prisma ni ejecuta `migrate deploy` en el PC del
 * cliente. Este script aplica de forma idempotente las columnas y tablas que
 * faltan antes de arrancar el servidor. Solo añade cosas: no borra estrategias,
 * despliegues ni diario. La única excepción es la caché `Dataset`, que se puede
 * reconstruir desde el proveedor de datos.
 */
const fs = require("node:fs");
const { DatabaseSync } = require("node:sqlite");
const { indexes, triggers } = require("./integrity-schema.cjs");

function columns(db, table) {
  return new Set(
    db.prepare(`PRAGMA table_info("${table}")`).all().map((row) => row.name),
  );
}

function hasTable(db, table) {
  return Boolean(
    db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name = ?")
      .get(table),
  );
}

function addColumn(db, table, name, definition) {
  if (!hasTable(db, table)) return;
  if (columns(db, table).has(name)) return;
  db.exec(`ALTER TABLE "${table}" ADD COLUMN "${name}" ${definition}`);
}

function create(db, sql) {
  db.exec(sql);
}

function defaultValueFor(column) {
  const type = String(column.type || "").toUpperCase();
  if (
    type.includes("INT") ||
    type.includes("REAL") ||
    type.includes("FLOA") ||
    type.includes("DOUB") ||
    type.includes("NUM") ||
    type.includes("BOOL")
  ) {
    return "0";
  }
  if (type.includes("DATE") || type.includes("TIME")) {
    return "'2026-01-01 00:00:00'";
  }
  return "''";
}

/**
 * Copia el esquema de la base inicial del paquete (`template.db`) a la base
 * del usuario: crea tablas nuevas, añade columnas que falten y recrea índices.
 *
 * Así una instalación antigua recibe los cambios de esquema sin perder sus
 * estrategias, despliegues ni diario. Solo se añade; nunca se borran datos.
 */
function syncSchemaFromTemplate(db, templatePath) {
  if (!templatePath || !fs.existsSync(templatePath)) return;

  const template = new DatabaseSync(templatePath, { readOnly: true });
  try {
    const existing = new Set(
      db
        .prepare("SELECT name FROM sqlite_master WHERE type='table'")
        .all()
        .map((row) => row.name),
    );
    const tables = template
      .prepare(
        "SELECT name, sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'",
      )
      .all();

    for (const table of tables) {
      if (existing.has(table.name) || !table.sql) continue;
      db.exec(table.sql);
    }

    for (const table of tables) {
      if (!existing.has(table.name)) continue;
      const current = columns(db, table.name);
      const wanted = template
        .prepare(`PRAGMA table_info("${table.name}")`)
        .all();
      for (const column of wanted) {
        if (current.has(column.name)) continue;
        const base = `"${column.name}" ${column.type || "TEXT"}`;
        const suffix =
          column.dflt_value !== null ? ` DEFAULT ${column.dflt_value}` : "";
        try {
          db.exec(
            `ALTER TABLE "${table.name}" ADD COLUMN ${base}${column.notnull ? " NOT NULL" : ""}${suffix}`,
          );
        } catch {
          // SQLite no deja añadir NOT NULL sin un valor por defecto constante.
          db.exec(
            `ALTER TABLE "${table.name}" ADD COLUMN ${base} DEFAULT ${defaultValueFor(column)}`,
          );
        }
      }
    }

    for (const index of template
      .prepare("SELECT sql FROM sqlite_master WHERE type='index' AND sql IS NOT NULL")
      .all()) {
      const sql = index.sql.replace(
        /^CREATE\s+(UNIQUE\s+)?INDEX\s+/i,
        (_match, unique) => `CREATE ${unique || ""}INDEX IF NOT EXISTS `,
      );
      try {
        db.exec(sql);
      } catch {
        // Datos antiguos que no cumplen un índice único: no bloquea el arranque.
      }
    }
  } finally {
    template.close();
  }
}

/**
 * Aplica los índices parciales y los triggers de la migración de integridad.
 *
 * `db push` crea las tablas, pero no los triggers ni los índices parciales.
 * Esto los añade de forma idempotente a las bases de escritorio existentes.
 */
function ensureIntegritySchema(db) {
  for (const sql of indexes) {
    try {
      db.exec(sql);
    } catch {
      // Tabla ausente en una base muy antigua o datos que no cumplen el índice.
    }
  }

  for (const [name, sql] of triggers) {
    try {
      const row = db
        .prepare(
          "SELECT sql FROM sqlite_master WHERE type='trigger' AND name = ?",
        )
        .get(name);
      const normalize = (value) =>
        String(value).replace(/;\s*$/, "").replace(/\s+/g, " ").trim();
      if (row && normalize(row.sql) === normalize(sql)) continue;
      // Una migración posterior puede redefinir el trigger (por ejemplo, para
      // admitir un plan nuevo). Se recrea solo si el SQL cambió.
      db.exec(`DROP TRIGGER IF EXISTS "${name}"`);
      db.exec(sql);
    } catch {
      // Tabla ausente en una base muy antigua.
    }
  }
}

function upgradeDatabase(dbPath, templatePath) {
  const db = new DatabaseSync(dbPath);
  try {
    db.exec("PRAGMA foreign_keys = OFF");

    syncSchemaFromTemplate(db, templatePath);

    // User: columnas de perfil e IA.
    addColumn(db, "User", "bio", "TEXT NOT NULL DEFAULT ''");
    addColumn(db, "User", "aiBaseUrl", "TEXT NOT NULL DEFAULT ''");
    addColumn(db, "User", "aiApiKey", "TEXT NOT NULL DEFAULT ''");
    addColumn(db, "User", "aiModel", "TEXT NOT NULL DEFAULT ''");
    addColumn(db, "User", "aiProtocol", "TEXT NOT NULL DEFAULT 'openai'");

    // Biblioteca pública: en bases antiguas la tabla no existe.
    create(
      db,
      `CREATE TABLE IF NOT EXISTS "StrategyShare" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "tokenHash" TEXT NOT NULL,
        "versionId" TEXT NOT NULL,
        "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "isPublic" BOOLEAN NOT NULL DEFAULT false,
        "title" TEXT NOT NULL DEFAULT '',
        "summary" TEXT NOT NULL DEFAULT '',
        "tags" TEXT NOT NULL DEFAULT '',
        "publishedAt" DATETIME,
        "views" INTEGER NOT NULL DEFAULT 0,
        "clones" INTEGER NOT NULL DEFAULT 0,
        "netProfitPct" REAL NOT NULL DEFAULT 0,
        "maxDrawdownPct" REAL NOT NULL DEFAULT 0,
        "totalTrades" INTEGER NOT NULL DEFAULT 0,
        "winRatePct" REAL NOT NULL DEFAULT 0,
        "sharpe" REAL,
        "score" REAL NOT NULL DEFAULT 0,
        CONSTRAINT "StrategyShare_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "StrategyVersion" ("id") ON DELETE CASCADE ON UPDATE CASCADE
      )`,
    );
    db.exec(
      'CREATE UNIQUE INDEX IF NOT EXISTS "StrategyShare_tokenHash_key" ON "StrategyShare"("tokenHash")',
    );
    db.exec(
      'CREATE UNIQUE INDEX IF NOT EXISTS "StrategyShare_versionId_key" ON "StrategyShare"("versionId")',
    );
    db.exec(
      'CREATE INDEX IF NOT EXISTS "StrategyShare_isPublic_publishedAt_idx" ON "StrategyShare"("isPublic", "publishedAt")',
    );
    db.exec(
      'CREATE INDEX IF NOT EXISTS "StrategyShare_isPublic_score_idx" ON "StrategyShare"("isPublic", "score")',
    );

    // BacktestRun: referencia al dataset exacto.
    addColumn(db, "BacktestRun", "datasetId", "TEXT");

    // Dataset: caché persistente. Es reconstruible, así que si viene del
    // esquema antiguo se vacía antes de añadir claves e índices únicos.
    if (hasTable(db, "Dataset")) {
      const current = columns(db, "Dataset");
      if (!current.has("key") || !current.has("candles")) {
        db.exec('DELETE FROM "Dataset"');
      }
      addColumn(db, "Dataset", "key", "TEXT NOT NULL DEFAULT ''");
      addColumn(db, "Dataset", "bars", "INTEGER NOT NULL DEFAULT 0");
      addColumn(db, "Dataset", "candles", "JSONB");
      addColumn(
        db,
        "Dataset",
        "updatedAt",
        "DATETIME NOT NULL DEFAULT '2026-11-09 00:00:00'",
      );
      db.exec('UPDATE "Dataset" SET "updatedAt" = CURRENT_TIMESTAMP WHERE "updatedAt" IS NULL');
      try {
        db.exec('DELETE FROM "Dataset" WHERE "key" = \'\'');
        db.exec(
          'CREATE UNIQUE INDEX IF NOT EXISTS "Dataset_key_key" ON "Dataset"("key")',
        );
        db.exec(
          'CREATE UNIQUE INDEX IF NOT EXISTS "Dataset_symbol_timeframe_provider_from_to_key" ON "Dataset"("symbol", "timeframe", "provider", "from", "to")',
        );
      } catch {
        // Si una base antigua tiene claves duplicadas, la caché se reconstruye
        // en la siguiente consulta; no se bloquea el arranque.
      }
    }
    try {
      db.exec(
        'CREATE INDEX IF NOT EXISTS "BacktestRun_datasetId_idx" ON "BacktestRun"("datasetId")',
      );
    } catch {
      // tabla ausente en una base muy antigua
    }

    create(
      db,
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
    );
    addColumn(
      db,
      "NotificationSetting",
      "monitorAlert",
      "BOOLEAN NOT NULL DEFAULT true",
    );
    db.exec(
      'CREATE UNIQUE INDEX IF NOT EXISTS "NotificationSetting_userId_key" ON "NotificationSetting"("userId")',
    );

    create(
      db,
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
    );
    db.exec(
      'CREATE UNIQUE INDEX IF NOT EXISTS "PushSubscription_endpoint_key" ON "PushSubscription"("endpoint")',
    );
    db.exec(
      'CREATE INDEX IF NOT EXISTS "PushSubscription_userId_idx" ON "PushSubscription"("userId")',
    );

    create(
      db,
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
    );
    addColumn(db, "Subscription", "termsAcceptedAt", "DATETIME");
    addColumn(db, "Subscription", "termsVersion", "TEXT NOT NULL DEFAULT ''");
    addColumn(db, "Subscription", "withdrawalWaiverAt", "DATETIME");
    addColumn(
      db,
      "Subscription",
      "cancelAtPeriodEnd",
      "BOOLEAN NOT NULL DEFAULT false",
    );
    db.exec(
      'CREATE UNIQUE INDEX IF NOT EXISTS "Subscription_userId_key" ON "Subscription"("userId")',
    );
    db.exec(
      'CREATE INDEX IF NOT EXISTS "Subscription_stripeSubscriptionId_idx" ON "Subscription"("stripeSubscriptionId")',
    );

    create(
      db,
      `CREATE TABLE IF NOT EXISTS "UsageEvent" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "userId" TEXT NOT NULL,
        "kind" TEXT NOT NULL,
        "amount" INTEGER NOT NULL DEFAULT 1,
        "metadata" JSONB,
        "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "UsageEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
      )`,
    );
    db.exec(
      'CREATE INDEX IF NOT EXISTS "UsageEvent_userId_kind_createdAt_idx" ON "UsageEvent"("userId", "kind", "createdAt")',
    );

    create(
      db,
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
    );
    addColumn(db, "WaitlistEntry", "consentAt", "DATETIME");
    db.exec(
      'CREATE UNIQUE INDEX IF NOT EXISTS "WaitlistEntry_email_plan_key" ON "WaitlistEntry"("email", "plan")',
    );
    db.exec(
      'CREATE INDEX IF NOT EXISTS "WaitlistEntry_plan_createdAt_idx" ON "WaitlistEntry"("plan", "createdAt")',
    );

    create(
      db,
      `CREATE TABLE IF NOT EXISTS "PriceAlert" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "userId" TEXT NOT NULL,
        "email" TEXT NOT NULL,
        "symbol" TEXT NOT NULL,
        "market" TEXT NOT NULL DEFAULT 'crypto',
        "direction" TEXT NOT NULL DEFAULT 'long',
        "entry" REAL,
        "takeProfit" REAL,
        "stopLoss" REAL,
        "status" TEXT NOT NULL DEFAULT 'active',
        "lastPrice" REAL,
        "lastCheckedAt" DATETIME,
        "triggeredAt" DATETIME,
        "triggeredKind" TEXT,
        "lastError" TEXT NOT NULL DEFAULT '',
        "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" DATETIME NOT NULL,
        CONSTRAINT "PriceAlert_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
      )`,
    );
    db.exec(
      'CREATE INDEX IF NOT EXISTS "PriceAlert_userId_status_idx" ON "PriceAlert"("userId", "status")',
    );
    db.exec(
      'CREATE INDEX IF NOT EXISTS "PriceAlert_status_updatedAt_idx" ON "PriceAlert"("status", "updatedAt")',
    );

    create(
      db,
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
    );
    db.exec(
      'CREATE UNIQUE INDEX IF NOT EXISTS "TeamMember_token_key" ON "TeamMember"("token")',
    );
    db.exec(
      'CREATE UNIQUE INDEX IF NOT EXISTS "TeamMember_ownerId_email_key" ON "TeamMember"("ownerId", "email")',
    );
    db.exec(
      'CREATE INDEX IF NOT EXISTS "TeamMember_userId_idx" ON "TeamMember"("userId")',
    );

    ensureIntegritySchema(db);

    db.exec("PRAGMA foreign_keys = ON");
  } finally {
    db.close();
  }
}

module.exports = { upgradeDatabase };
