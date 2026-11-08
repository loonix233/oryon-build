/**
 * Servidor aislado para Playwright.
 *
 * - Borra `prisma/e2e.db` y el buzón de correo de pruebas.
 * - Aplica las migraciones versionadas.
 * - Compila Next y arranca `next start` en 127.0.0.1:3100.
 *
 * No toca la base de desarrollo ni el `.mail-outbox.jsonl` real.
 */
import { execSync, spawn } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const nextBin = resolve(root, "node_modules/next/dist/bin/next");

const env = {
  ...process.env,
  NODE_ENV: "production",
  DATABASE_URL: "file:./e2e.db",
  ORYON_APP_URL: "http://127.0.0.1:3100",
  ORYON_COOKIE_SECURE: "false",
  ORYON_DATA_DIR: resolve(root, ".e2e-data"),
  ORYON_MAIL_OUTBOX: ".e2e-mail.jsonl",
  ORYON_HEAVY_CONCURRENCY: "1",
  ORYON_HEAVY_QUEUE_MAX: "10",
  ORYON_HEAVY_QUEUE_TIMEOUT_MS: "60000",
  NEXT_TELEMETRY_DISABLED: "1",
};

// No heredar modos que cerrarían el registro o cambiarían el flujo.
delete env.ORYON_ALLOWED_EMAIL;
delete env.ORYON_SINGLE_USER;
delete env.ORYON_DESKTOP_AUTOLOGIN;
delete env.ORYON_DESKTOP_AUTOLOGIN_TOKEN;
delete env.SENTRY_DSN;
delete env.NEXT_PUBLIC_SENTRY_DSN;
delete env.GLITCHTIP_DSN;

for (const file of [
  "prisma/e2e.db",
  "prisma/e2e.db-journal",
  "prisma/e2e.db-wal",
  "prisma/e2e.db-shm",
  ".e2e-mail.jsonl",
  ".e2e-data",
]) {
  const path = resolve(root, file);
  if (existsSync(path)) {
    rmSync(path, { force: true, recursive: file === ".e2e-data" });
  }
}

console.log("[e2e] aplicando migraciones a prisma/e2e.db");
execSync("npx prisma migrate deploy", {
  cwd: root,
  env,
  stdio: "inherit",
});

if (process.env.E2E_SKIP_BUILD === "1" && existsSync(resolve(root, ".next/BUILD_ID"))) {
  console.log("[e2e] reutilizando el build de .next");
} else {
  console.log("[e2e] compilando Next");
  execSync(`node "${nextBin}" build`, {
    cwd: root,
    env,
    stdio: "inherit",
  });
}

console.log("[e2e] arrancando servidor en 127.0.0.1:3100");
const child = spawn(
  process.execPath,
  [nextBin, "start", "--hostname", "127.0.0.1", "--port", "3100"],
  { cwd: root, env, stdio: "inherit" },
);

const stop = () => {
  if (!child.killed) child.kill("SIGTERM");
};

process.on("SIGINT", stop);
process.on("SIGTERM", stop);
process.on("exit", stop);

child.on("exit", (code) => {
  process.exit(code ?? 0);
});
