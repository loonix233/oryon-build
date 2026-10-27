/**
 * Crea (o actualiza) la cuenta propietaria en la base Postgres de producción.
 *
 * Uso:
 *   ORYON_OWNER_EMAIL=hugo@gmail.com \
 *   ORYON_OWNER_PASSWORD='...' \
 *   DATABASE_URL='postgres://...' \
 *   node scripts/seed-owner.mjs
 *
 * No guarda la contraseña en el repositorio ni en Vercel: solo su hash scrypt
 * (el mismo formato que usa la app) en la base de datos.
 */
import { execSync } from "node:child_process";
import { randomBytes, scryptSync } from "node:crypto";
import { readFileSync, writeFileSync, unlinkSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const email = (process.env.ORYON_OWNER_EMAIL ?? "").trim().toLowerCase();
const password = process.env.ORYON_OWNER_PASSWORD ?? "";

if (!email || !password) {
  console.error(
    "Faltan ORYON_OWNER_EMAIL y ORYON_OWNER_PASSWORD en el entorno.",
  );
  process.exit(1);
}

if (password.length < 8) {
  console.error("La contraseña necesita al menos 8 caracteres.");
  process.exit(1);
}

if (!process.env.DATABASE_URL) {
  console.error("Falta DATABASE_URL con la cadena de Postgres.");
  process.exit(1);
}

const PARAMS = { N: 16_384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

function hashPassword(value) {
  const salt = randomBytes(16);
  const key = scryptSync(value, salt, 64, PARAMS);
  return ["scrypt", PARAMS.N, PARAMS.r, PARAMS.p, salt.toString("hex"), key.toString("hex")].join("$");
}

const schemaPath = resolve(root, "prisma/schema.prisma");
const seedSchemaPath = resolve(root, "prisma/schema.seed.prisma");

const schema = readFileSync(schemaPath, "utf8")
  .replace('provider = "sqlite"', 'provider = "postgresql"')
  .replace(
    'generator client {\n  provider = "prisma-client-js"\n}',
    'generator client {\n  provider = "prisma-client-js"\n  output = "../node_modules/.prisma/client-postgres"\n}',
  );

writeFileSync(seedSchemaPath, schema, "utf8");

try {
  execSync("npx prisma generate --schema prisma/schema.seed.prisma", {
    cwd: root,
    stdio: "inherit",
  });

  const { PrismaClient } = require("../node_modules/.prisma/client-postgres");
  const prisma = new PrismaClient();

  try {
    const passwordHash = hashPassword(password);
    const user = await prisma.user.upsert({
      where: { email },
      update: {
        passwordHash,
        emailVerifiedAt: new Date(),
        name: "Hugo",
      },
      create: {
        email,
        passwordHash,
        emailVerifiedAt: new Date(),
        name: "Hugo",
      },
      select: { id: true, email: true, emailVerifiedAt: true },
    });

    console.log(
      `Cuenta lista: ${user.email} (${user.id}) verificada=${Boolean(
        user.emailVerifiedAt,
      )}`,
    );
  } finally {
    await prisma.$disconnect();
  }
} finally {
  try {
    unlinkSync(seedSchemaPath);
  } catch {
    // ya no existe
  }
}
