/**
 * Genera el cliente de Prisma según el entorno.
 *
 * - Local (DATABASE_URL empieza por `file:`): esquema SQLite tal cual.
 * - Vercel/Postgres: copia el esquema con `provider = "postgresql"`.
 *
 * Se ejecuta en `postinstall`, antes de que exista `.vercel/`. Sin esto, un
 * `npm install` con DATABASE_URL de Postgres falla al validar el esquema SQLite.
 */
import { execSync } from "node:child_process";
import { root, isPostgres, writePostgresSchema } from "./prisma-env.mjs";

if (!isPostgres()) {
  execSync("npx prisma generate", { cwd: root, stdio: "inherit", env: process.env });
  process.exit(0);
}

const schema = writePostgresSchema();

execSync(`npx prisma generate --schema "${schema}"`, {
  cwd: root,
  stdio: "inherit",
  env: process.env,
});
