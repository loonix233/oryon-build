#!/usr/bin/env node
/**
 * Publica un instalador de Oryon sin GitHub.
 *
 * 1. Usa el .exe ya empaquetado en `desktop/dist`.
 * 2. Lo sube a Vercel Blob (almacenamiento público del proyecto).
 * 3. Reescribe `public/downloads/latest.yml` (lo lee electron-updater) y
 *    `public/downloads/releases.json` (lo lee la página /descargar).
 *
 * Después solo queda desplegar: `git add public/downloads && npm run deploy`.
 *
 * Uso:
 *   npm run desktop:release
 *   npm run desktop:release -- --notes "Arregla el puente MT5;Mejora el arranque"
 */
import { execSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const pkg = JSON.parse(
  fs.readFileSync(path.join(root, "package.json"), "utf8"),
);
const version = String(pkg.version);
const installer = path.join(
  root,
  "desktop",
  "dist",
  `Oryon-Setup-${version}.exe`,
);

function fail(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

if (!fs.existsSync(installer)) {
  fail(
    `No existe ${path.relative(root, installer)}. Ejecuta antes: npm run desktop:package`,
  );
}

const notesArg = process.argv.indexOf("--notes");
const notes =
  notesArg >= 0 && process.argv[notesArg + 1]
    ? String(process.argv[notesArg + 1])
        .split(";")
        .map((line) => line.trim())
        .filter(Boolean)
    : [];

const bytes = fs.statSync(installer).size;
const sha512 = crypto
  .createHash("sha512")
  .update(fs.readFileSync(installer))
  .digest("base64");
const releasedAt = new Date().toISOString();
const fileName = path.basename(installer);

console.log(`Instalador: ${fileName}`);
console.log(`Versión:    ${version}`);
console.log(`Tamaño:     ${(bytes / (1024 * 1024)).toFixed(1)} MB`);
console.log("Subiendo a Vercel Blob…");

let url = "";
try {
  const command = `npx --yes vercel@latest blob put "${installer}" --access public --pathname "downloads/${fileName}" --force`;
  const output = execSync(command, {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: 10 * 1024 * 1024,
  });
  const match = output.match(/https:\/\/[^\s"']+/);
  url = match ? match[0] : "";
} catch (error) {
  const detail = String(error?.stderr || error?.message || error);
  fail(
    `No se pudo subir el instalador a Vercel Blob.\n${detail.slice(0, 800)}`,
  );
}

if (!url) {
  fail("La subida terminó sin devolver la URL pública del instalador.");
}

console.log(`URL pública: ${url}`);

const latestYml = [
  `version: ${version}`,
  "files:",
  `  - url: ${url}`,
  `    sha512: ${sha512}`,
  `    size: ${bytes}`,
  `path: ${url}`,
  `sha512: ${sha512}`,
  `releaseDate: '${releasedAt}'`,
  "",
].join("\n");

const downloadsDir = path.join(root, "public", "downloads");
fs.mkdirSync(downloadsDir, { recursive: true });
fs.writeFileSync(path.join(downloadsDir, "latest.yml"), latestYml, "utf8");

const releasesPath = path.join(downloadsDir, "releases.json");
let current = { updatedAt: releasedAt, releases: [] };
if (fs.existsSync(releasesPath)) {
  try {
    current = JSON.parse(fs.readFileSync(releasesPath, "utf8"));
  } catch {
    current = { updatedAt: releasedAt, releases: [] };
  }
}

const existing = Array.isArray(current.releases) ? current.releases : [];
const entry = {
  version,
  releasedAt,
  installerUrl: url,
  sizeBytes: bytes,
  sha512,
  notes,
};

const releases = [
  entry,
  ...existing.filter((item) => item && item.version !== version),
].slice(0, 20);

fs.writeFileSync(
  releasesPath,
  `${JSON.stringify({ updatedAt: releasedAt, releases }, null, 2)}\n`,
  "utf8",
);

console.log("\nListo. Archivos actualizados:");
console.log("  public/downloads/latest.yml");
console.log("  public/downloads/releases.json");
console.log("\nSiguiente paso:");
console.log("  git add public/downloads && git commit -m \"release: Oryon " + version + "\" && npm run deploy");
