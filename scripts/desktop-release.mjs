#!/usr/bin/env node
/**
 * Publica un instalador de Oryon.
 *
 * 1. Usa el .exe ya empaquetado en `desktop/dist`.
 * 2. Lo sube al hosting propio por FTP/FTPS si hay variables `ORYON_UPLOAD_*`,
 *    si no a S3/R2, luego a Vercel Blob y, como último recurso, a GitHub
 *    Releases.
 * 3. Reescribe `public/downloads/latest.yml` (lo lee electron-updater) y
 *    `public/downloads/releases.json` (lo lee la página /descargar).
 *
 * Después solo queda desplegar: `git add public/downloads && npm run deploy`.
 *
 * Uso:
 *   npm run desktop:release
 *   npm run desktop:release -- --notes "Arregla el puente MT5;Mejora el arranque"
 *   npm run desktop:release -- --installer C:\ruta\Oryon-Setup-0.1.28.exe
 *
 * `--installer` sirve para publicar un instalador ya firmado (por ejemplo, el
 * que devuelve tu certificado o Azure Trusted Signing). El SHA-512 se calcula
 * sobre ese archivo, no sobre el que genera electron-builder sin firmar.
 */
import { execSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { s3PutFile } from "./s3-upload.mjs";
import { uploadConfig, uploadToHosting } from "./upload-hosting.mjs";

const root = process.cwd();
const pkg = JSON.parse(
  fs.readFileSync(path.join(root, "package.json"), "utf8"),
);
const version = String(pkg.version);
const installerArg = process.argv.indexOf("--installer");
const installer =
  installerArg >= 0 && process.argv[installerArg + 1]
    ? path.resolve(process.argv[installerArg + 1])
    : path.join(root, "desktop", "dist", `Oryon-Setup-${version}.exe`);

function fail(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

if (!fs.existsSync(installer)) {
  fail(
    `No existe ${path.relative(root, installer)}. Ejecuta antes: npm run desktop:package o pasa --installer <ruta>`,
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

const downloadRepo =
  process.env.ORYON_DOWNLOAD_REPO?.trim() || "loonix233/oryon-downloads";

function gh(command) {
  try {
    execSync(command, {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 10 * 1024 * 1024,
    });
    return { ok: true, output: "" };
  } catch (error) {
    return {
      ok: false,
      output: `${error?.stdout ?? ""}\n${error?.stderr ?? ""}`,
    };
  }
}

/**
 * GitHub Releases del repositorio público de instaladores. Se usa como
 * respaldo cuando Vercel Blob no acepta la subida (cuota llena o incompleta),
 * sin publicar el código fuente.
 */
function uploadToGithub() {
  const tag = `v${version}`;
  const target = `https://github.com/${downloadRepo}/releases/download/${tag}/${fileName}`;
  const notesFile = path.join(os.tmpdir(), `oryon-release-notes-${version}.txt`);
  fs.writeFileSync(notesFile, `${notes.join("\n")}\n`, "utf8");

  try {
    const exists = gh(`gh release view ${tag} --repo ${downloadRepo}`);
    const upload = exists.ok
      ? gh(
          `gh release upload ${tag} "${installer}" --repo ${downloadRepo} --clobber`,
        )
      : gh(
          `gh release create ${tag} "${installer}" --repo ${downloadRepo} --title "Oryon ${version}" --notes-file "${notesFile}" --latest`,
        );

    if (!upload.ok) {
      return { url: "", output: upload.output };
    }
    return { url: target, output: "" };
  } finally {
    fs.rmSync(notesFile, { force: true });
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

/**
 * Orden de subida: hosting propio (FTP/FTPS) si está configurado, luego S3/R2,
 * después Vercel Blob y, si todo falla, GitHub Releases. Así el instalador no
 * depende de una sola cuota.
 */
let hosting = null;
try {
  hosting = uploadConfig();
} catch (error) {
  console.warn(
    `Configuración de hosting ignorada: ${error instanceof Error ? error.message : String(error)}`,
  );
}

const s3Config = {
  endpoint: (process.env.ORYON_S3_ENDPOINT ?? "").trim(),
  bucket: (process.env.ORYON_S3_BUCKET ?? "").trim(),
  region: (process.env.ORYON_S3_REGION ?? "auto").trim() || "auto",
  accessKeyId: (process.env.ORYON_S3_ACCESS_KEY_ID ?? "").trim(),
  secretAccessKey: (process.env.ORYON_S3_SECRET_ACCESS_KEY ?? "").trim(),
  publicUrl: (process.env.ORYON_S3_PUBLIC_URL ?? "").trim(),
};
const s3Ready =
  Boolean(s3Config.endpoint && s3Config.bucket && s3Config.publicUrl) &&
  Boolean(s3Config.accessKeyId && s3Config.secretAccessKey);

let url = "";
const skipUpload = process.argv.includes("--skip-upload");

if (skipUpload) {
  // Útil si la subida se hizo a mano con `vercel blob put` o con otro cliente.
  const base = (
    process.env.ORYON_BLOB_PUBLIC_BASE?.trim() ||
    "https://yzhzlznrtbsbvvgo.public.blob.vercel-storage.com"
  ).replace(/\/$/, "");
  url = `${base}/downloads/${fileName}`;
  console.log(`Subida omitida. URL: ${url}`);
} else {
  if (hosting) {
    console.log(`Subiendo a ${hosting.publicUrl}…`);
    try {
      const result = await uploadToHosting(hosting, installer);
      if (result.ok) {
        url = result.publicUrl;
      } else {
        console.warn(result.message);
      }
    } catch (error) {
      console.warn(
        `No se pudo subir al hosting: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  if (!url && s3Ready) {
    console.log(`Subiendo a ${s3Config.publicUrl}…`);
    try {
      const result = await s3PutFile(s3Config, `downloads/${fileName}`, installer);
      if (result.ok) {
        url = result.publicUrl;
      } else {
        console.warn(
          `El almacén S3/R2 respondió ${result.status}. ${result.body}`,
        );
      }
    } catch (error) {
      console.warn(
        `No se pudo subir a S3/R2: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  if (!url) {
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
    console.warn("Vercel Blob no aceptó la subida; usando GitHub Releases público.");
    const github = uploadToGithub();
    url = github.url;
    if (!url) {
      fail(
        `No se pudo subir el instalador al hosting, S3/R2, Vercel Blob ni a GitHub.\n${uploadOutput.slice(0, 500)}\n${github.output.slice(0, 500)}`,
      );
    }
  }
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
const droppedBlob = dropped.filter((item) =>
  String(item.installerUrl).includes(".blob.vercel-storage.com"),
);
if (droppedBlob.length > 0) {
  const paths = droppedBlob.map(
    (item) => `downloads/Oryon-Setup-${item.version}.exe`,
  );
  // El CLI pide confirmar cada borrado con `--confirm-name`; sin esto la
  // limpieza fallaba en silencio y la cuota de 1 GB acababa llena (403 en las
  // descargas de la app).
  const confirm = paths.map((item) => `--confirm-name ${item}`).join(" ");
  run(`npx --yes vercel@latest blob delete ${paths.join(" ")} ${confirm} 2>&1`);
}
if (dropped.length > 0) {
  fs.writeFileSync(
    releasesPath,
    `${JSON.stringify({ updatedAt: releasedAt, releases: kept }, null, 2)}\n`,
    "utf8",
  );
  console.log(`Retirados ${dropped.length} instaladores antiguos del historial.`);
}

/**
 * GitHub también acumula binarios: se dejan solo las dos releases más recientes
 * del repositorio de descargas (con su etiqueta) y se borra el resto.
 */
function pruneGithubReleases() {
  try {
    const listed = execSync(
      `gh release list --repo ${downloadRepo} --limit 100 --json tagName,createdAt`,
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    );
    const all = JSON.parse(listed)
      .filter((item) => /^v\d+\.\d+\.\d+$/.test(String(item.tagName)))
      .sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    for (const release of all.slice(KEEP_VERSIONS)) {
      try {
        execSync(
          `gh release delete ${release.tagName} --repo ${downloadRepo} --yes --cleanup-tag`,
          { stdio: "ignore" },
        );
        console.log(`Retirada la release ${release.tagName} de descargas.`);
      } catch {
        // Si falla, la próxima publicación lo vuelve a intentar.
      }
    }
  } catch {
    // Sin `gh` o sin permisos: no es un motivo para fallar la publicación.
  }
}

pruneGithubReleases();

console.log("\nListo. Archivos actualizados:");
console.log("  public/downloads/latest.yml");
console.log("  public/downloads/releases.json");
console.log("\nSiguiente paso:");
console.log("  git add public/downloads && git commit -m \"release: Oryon " + version + "\" && npm run deploy");
