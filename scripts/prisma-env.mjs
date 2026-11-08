/**
 * Utilidades compartidas por los scripts de Prisma.
 *
 * El esquema de `prisma/schema.prisma` es SQLite para desarrollo y escritorio.
 * Cuando `DATABASE_URL` apunta a Postgres (Vercel, Neon, Supabase…) se genera
 * una copia con `provider = "postgresql"` en `prisma/postgres/schema.prisma`.
 * Esa copia está ignorada por git: se regenera en `postinstall` y en el build.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const baseSchemaPath = resolve(root, "prisma/schema.prisma");
export const postgresSchemaPath = resolve(root, "prisma/postgres/schema.prisma");

export function isPostgres() {
  const url = process.env.DATABASE_URL ?? "";
  return url.length > 0 && !url.startsWith("file:");
}

/** Genera el esquema Postgres y devuelve su ruta absoluta. */
export function writePostgresSchema() {
  const source = readFileSync(baseSchemaPath, "utf8");

  if (!source.includes('provider = "sqlite"')) {
    throw new Error(
      "El esquema local ya no es SQLite. Revisa scripts/prisma-env.mjs.",
    );
  }

  mkdirSync(dirname(postgresSchemaPath), { recursive: true });
  writeFileSync(
    postgresSchemaPath,
    source.replace('provider = "sqlite"', 'provider = "postgresql"'),
    "utf8",
  );

  return postgresSchemaPath;
}
