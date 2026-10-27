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
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const url = process.env.DATABASE_URL ?? "";
const isPostgres = url.length > 0 && !url.startsWith("file:");

if (!isPostgres) {
  execSync("npx prisma generate", { cwd: root, stdio: "inherit", env: process.env });
  process.exit(0);
}

const schema = readFileSync(resolve(root, "prisma/schema.prisma"), "utf8");
const postgresSchemaPath = resolve(root, "prisma/schema.vercel.prisma");

writeFileSync(
  postgresSchemaPath,
  schema.replace('provider = "sqlite"', 'provider = "postgresql"'),
  "utf8",
);

execSync("npx prisma generate --schema prisma/schema.vercel.prisma", {
  cwd: root,
  stdio: "inherit",
  env: process.env,
});
