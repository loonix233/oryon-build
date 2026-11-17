/**
 * Aplica las migraciones versionadas.
 *
 * - SQLite (local/escritorio): `prisma/migrations`.
 * - Postgres (Vercel/Neon/Supabase): `prisma/postgres/migrations`.
 *
 * Si la base de producción ya existía creada con `db push`, no tiene tabla
 * `_prisma_migrations` y `migrate deploy` falla con P3005 ("schema is not
 * empty"). En ese caso se marca la migración inicial como aplicada y se
 * reintenta: el esquema ya coincide con esa migración.
 */
import { execSync } from "node:child_process";
import { isPostgres, root, writePostgresSchema } from "./prisma-env.mjs";

const INITIAL_MIGRATION = "20261108120000_init";

const schema = isPostgres()
  ? writePostgresSchema()
  : `${root}/prisma/schema.prisma`;

// Neon y otros Postgres gestionados dan una URL pooled para la aplicación y
// una directa para tareas de administración. Las migraciones necesitan la
// directa: el pooler no mantiene bien el advisory lock de Prisma y el build
// falla con P1002. En SQLite no hay nada que cambiar.
const migrationEnv = { ...process.env };
if (isPostgres() && process.env.DATABASE_URL_UNPOOLED?.trim()) {
  migrationEnv.DATABASE_URL = process.env.DATABASE_URL_UNPOOLED.trim();
  // Neon puede dejar el advisory lock de Prisma colgado tras un build
  // interrumpido. En producción solo hay un build a la vez, así que se puede
  // desactivar ese lock para esta migración.
  migrationEnv.PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK = "true";
  console.log("Migrando con la conexión directa (DATABASE_URL_UNPOOLED).");
}

function deploy() {
  try {
    const output = execSync(
      `npx prisma migrate deploy --schema "${schema}"`,
      { cwd: root, env: migrationEnv, encoding: "utf8", stdio: "pipe" },
    );
    process.stdout.write(output);
    return { status: 0, output };
  } catch (error) {
    const output = `${error.stdout ?? ""}${error.stderr ?? ""}`;
    process.stdout.write(output);
    return { status: error.status ?? 1, output };
  }
}

function resolveBaseline() {
  console.log(
    `Base existente sin historial de migraciones. Marcando ${INITIAL_MIGRATION} como aplicada.`,
  );
  execSync(
    `npx prisma migrate resolve --applied ${INITIAL_MIGRATION} --schema "${schema}"`,
    { cwd: root, env: migrationEnv, stdio: "inherit" },
  );
}

let result = deploy();

if (result.status !== 0 && isPostgres() && /P3005|not empty/i.test(result.output)) {
  if (process.env.ORYON_ALLOW_DB_BASELINE !== "true") {
    console.error(
      "La base no tiene historial de migraciones (P3005). Revisa el esquema y, solo si confirmas que coincide con la migración inicial, define ORYON_ALLOW_DB_BASELINE=true para marcarla como aplicada.",
    );
    process.exit(1);
  }
  resolveBaseline();
  result = deploy();
}

process.exit(result.status);
