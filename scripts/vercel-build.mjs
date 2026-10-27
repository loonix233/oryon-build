/**
 * Build para Vercel.
 *
 * En local la base es SQLite (`prisma/dev.db`). Vercel no tiene disco
 * persistente, así que en el despliegue se genera el mismo esquema con
 * `provider = "postgresql"` y se aplica contra la base Postgres del proyecto.
 *
 * El esquema de local no se toca: se escribe una copia en
 * `prisma/schema.vercel.prisma`, que está ignorada por git.
 */
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const schemaPath = resolve(root, "prisma/schema.prisma");
const vercelSchemaPath = resolve(root, "prisma/schema.vercel.prisma");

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

function run(command) {
  execSync(command, { cwd: root, stdio: "inherit", env: process.env });
}

run("npx prisma generate --schema prisma/schema.vercel.prisma");

if (!process.env.DATABASE_URL) {
  throw new Error(
    "Falta DATABASE_URL con la cadena de conexión de Postgres en Vercel.",
  );
}

// Base nueva: se crea el esquema tal cual. Sin datos que perder.
run(
  "npx prisma db push --schema prisma/schema.vercel.prisma --skip-generate --accept-data-loss",
);

run("npx next build");
