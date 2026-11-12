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
const notesFileArg = process.argv.indexOf("--notes-file");
const notes =
  notesFileArg >= 0 && process.argv[notesFileArg + 1]
    ? fs
        .readFileSync(process.argv[notesFileArg + 1], "utf8")
        .split(/\r?\n/)
        .map((line) => line.replace(/^[-*]\s*/, "").trim())
        .filter(Boolean)
    : notesArg >= 0 && process.argv[notesArg + 1]
      ? String(process.argv[notesArg + 1])
          .split(";")
          .map((line) => line.trim())
          .filter(Boolean)
      : [];

/** Ejecuta un comando y devuelve stdout + stderr juntos. */
function run(command) {
  try {
    return execSync(command, {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 10 * 1024 * 1024,
    });
  } catch (error) {
    return `${error?.stdout ?? ""}\n${error?.stderr ?? ""}`;
  }
}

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
const skipUpload = process.argv.includes("--skip-upload");

if (skipUpload) {
  // Útil si la subida se hizo a mano con `vercel blob put`.
  const base = (
    process.env.ORYON_BLOB_PUBLIC_BASE?.trim() ||
    "https://yzhzlznrtbsbvvgo.public.blob.vercel-storage.com"
  ).replace(/\/$/, "");
  url = `${base}/downloads/${fileName}`;
  console.log(`Subida omitida. URL: ${url}`);
} else {
  // El CLI escribe el resultado en stdout o stderr según la versión: se juntan.
  const uploadOutput = run(
    `npx --yes vercel@latest blob put "${installer}" --access public --pathname "downloads/${fileName}" --force 2>&1`,
  );
  url = uploadOutput.match(/https:\/\/[^\s"']+\.exe/)?.[0] ?? "";

  if (!url) {
    // Si la subida fue bien pero no imprimió la URL, se busca en el listado.
    const listOutput = run(`npx --yes vercel@latest blob list 2>&1`);
    const row = listOutput
      .split(/\r?\n/)
      .find((line) => line.includes(`downloads/${fileName}`));
    url = row?.match(/https:\/\/[^\s"']+/)?.[0] ?? "";
  }

  if (!url) {
    fail(
      `No se pudo subir el instalador a Vercel Blob.\n${uploadOutput.slice(0, 800)}`,
    );
  }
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

// El plan gratuito de Vercel Blob tiene 1 GB: se conservan los dos
// instaladores más recientes y se borran los anteriores.
const KEEP_VERSIONS = 2;
const kept = releases.slice(0, KEEP_VERSIONS);
const dropped = releases.slice(KEEP_VERSIONS);
if (dropped.length > 0) {
  const paths = dropped
    .map((item) => `downloads/Oryon-Setup-${item.version}.exe`)
    .join(" ");
  run(`npx --yes vercel@latest blob delete ${paths} 2>&1`);
  fs.writeFileSync(
    releasesPath,
    `${JSON.stringify({ updatedAt: releasedAt, releases: kept }, null, 2)}\n`,
    "utf8",
  );
  console.log(`Borrados ${dropped.length} instaladores antiguos del almacenamiento.`);
}

console.log("\nListo. Archivos actualizados:");
console.log("  public/downloads/latest.yml");
console.log("  public/downloads/releases.json");
console.log("\nSiguiente paso:");
console.log("  git add public/downloads && git commit -m \"release: Oryon " + version + "\" && npm run deploy");
