/**
 * Build de producción con detección de entorno.
 *
 * - En local (`DATABASE_URL` empieza por `file:` o no existe) compila tal cual
 *   contra SQLite.
 * - En Vercel/Postgres genera una copia del esquema con `provider =
 *   "postgresql"`, aplica las migraciones versionadas de `prisma/postgres` y
 *   compila. Vercel no tiene disco persistente, así que SQLite no sirve allí.
 *
 * El esquema de local no se toca: la copia vive en
 * `prisma/postgres/schema.prisma`, que está ignorada por git.
 *
 * Se usa como script `build` para que Vercel lo ejecute por la ruta de
 * `npm run build` (la de `buildCommand` falla en Windows: el CLI lanza
 * `cmd.exe` sin `PATH`).
 */
import { execSync } from "node:child_process";
import { unlinkSync, existsSync } from "node:fs";
import { root, isPostgres, postgresSchemaPath, writePostgresSchema } from "./prisma-env.mjs";

function run(command) {
  execSync(command, { cwd: root, stdio: "inherit", env: process.env });
}

if (!isPostgres()) {
  if (process.env.VERCEL) {
    throw new Error(
      "DATABASE_URL debe apuntar a Postgres en Vercel. SQLite no tiene disco persistente y el despliegue no debe continuar.",
    );
  }
  console.log("Build local: base SQLite, sin tocar el esquema.");
  run("npx next build");
  process.exit(0);
}

const schema = writePostgresSchema();
console.log("Esquema Postgres generado en prisma/postgres/schema.prisma");

try {
  // Aplica migraciones (con baseline automático si la base ya existía).
  run("node scripts/db-deploy.mjs");
  run(`npx prisma generate --schema "${schema}"`);
  run("npx next build");
} finally {
  if (existsSync(postgresSchemaPath)) {
    try {
      unlinkSync(postgresSchemaPath);
    } catch {
      // Windows puede mantener el archivo abierto; no es crítico.
    }
  }
}
