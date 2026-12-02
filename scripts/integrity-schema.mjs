/**
 * Genera `desktop/integrity-schema.cjs` a partir de las migraciones SQLite.
 *
 * `prisma db push` crea las tablas del escritorio pero no los triggers ni los
 * índices parciales. La app los aplica al arrancar con `schema-upgrade.cjs`,
 * que lee este archivo. Se regenera con:
 *
 *   node scripts/integrity-schema.mjs
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const migrationsDir = join(root, "prisma", "migrations");
const output = join(root, "desktop", "integrity-schema.cjs");

/** Trocea el SQL por `;` al final de línea, respetando los triggers. */
function statements(sql) {
  const clean = sql
    .split(/\r?\n/)
    .filter((line) => !line.trimStart().startsWith("--"))
    .join("\n");
  return clean
    .split(/;\s*(?:\r?\n|$)/)
    .map((part) => part.trim())
    .filter(Boolean);
}

const folders = readdirSync(migrationsDir)
  .filter((name) => name !== "migration_lock.toml")
  .filter((name) => {
    const full = join(migrationsDir, name);
    return statSync(full).isDirectory();
  })
  .sort();

const indexes = [];
const triggers = new Map();
const seen = new Set();

for (const folder of folders) {
  const file = join(migrationsDir, folder, "migration.sql");
  let sql;
  try {
    sql = readFileSync(file, "utf8");
  } catch {
    continue;
  }

  for (const statement of statements(sql)) {
    const trigger = statement.match(/^CREATE TRIGGER "([^"]+)"/i);
    if (trigger) {
      // Las migraciones se aplican en orden: una redefinición posterior
      // (por ejemplo, para añadir un plan nuevo) gana a la original.
      triggers.set(trigger[1], `${statement};`);
      continue;
    }

    const index = statement.match(/^CREATE UNIQUE INDEX (?:IF NOT EXISTS )?"([^"]+)"/i);
    if (index) {
      // Solo los parciales: los únicos normales ya los crea `db push`.
      if (!/\bWHERE\b/i.test(statement)) continue;
      if (seen.has(index[1])) continue;
      seen.add(index[1]);
      const guarded = statement.includes("IF NOT EXISTS")
        ? statement
        : statement.replace(
            /^CREATE UNIQUE INDEX /i,
            "CREATE UNIQUE INDEX IF NOT EXISTS ",
          );
      indexes.push(`${guarded};`);
    }
  }
}

const lines = [
  "// Generado por scripts/integrity-schema.mjs desde prisma/migrations.",
  "// No editar a mano: vuelve a generarlo si cambia una migración.",
  "module.exports = {",
  "  indexes: [",
  ...indexes.map((sql) => `    ${JSON.stringify(sql)},`),
  "  ],",
  "  triggers: [",
  ...[...triggers].map(
    ([name, sql]) => `    [${JSON.stringify(name)}, ${JSON.stringify(sql)}],`,
  ),
  "  ],",
  "};",
  "",
];

writeFileSync(output, lines.join("\n"), "utf8");
console.log(
  `integrity-schema.cjs: ${indexes.length} índices y ${triggers.size} triggers.`,
);
