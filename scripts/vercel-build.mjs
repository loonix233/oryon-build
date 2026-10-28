/**
 * Build de producción con detección de entorno.
 *
 * - En local (`DATABASE_URL` empieza por `file:` o no existe) compila tal cual
 *   contra SQLite.
 * - En Vercel/Postgres genera una copia del esquema con `provider =
 *   "postgresql"`, la aplica contra la base del proyecto y compila. Vercel no
 *   tiene disco persistente, así que SQLite no sirve allí.
 *
 * El esquema de local no se toca: la copia vive en
 * `prisma/schema.vercel.prisma`, que está ignorada por git.
 *
 * Se usa como script `build` para que Vercel lo ejecute por la ruta de
 * `npm run build` (la de `buildCommand` falla en Windows: el CLI lanza
 * `cmd.exe` sin `PATH`).
 */
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync, unlinkSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const schemaPath = resolve(root, "prisma/schema.prisma");
const vercelSchemaPath = resolve(root, "prisma/schema.vercel.prisma");

function run(command) {
  execSync(command, { cwd: root, stdio: "inherit", env: process.env });
}

const databaseUrl = process.env.DATABASE_URL ?? "";
const isPostgres = databaseUrl.length > 0 && !databaseUrl.startsWith("file:");

if (!isPostgres) {
  console.log("Build local: base SQLite, sin tocar el esquema.");
  run("npx next build");
  process.exit(0);
}

const source = readFileSync(schemaPath, "utf8");
if (!source.includes('provider = "sqlite"')) {
  throw new Error(
    "El esquema local ya no es SQLite. Revisa scripts/vercel-build.mjs.",
  );
}

writeFileSync(
  vercelSchemaPath,
  source.replace('provider = "sqlite"', 'provider = "postgresql"'),
  "utf8",
);
console.log("Esquema Postgres generado en prisma/schema.vercel.prisma");

try {
  run("npx prisma generate --schema prisma/schema.vercel.prisma");

  // Base nueva: se crea el esquema tal cual. Sin datos que perder.
  run(
    "npx prisma db push --schema prisma/schema.vercel.prisma --skip-generate --accept-data-loss",
  );

  run("npx next build");
} finally {
  if (existsSync(vercelSchemaPath)) {
    try {
      unlinkSync(vercelSchemaPath);
    } catch {
      // Windows puede mantener el archivo abierto; no es crítico.
    }
  }
}
