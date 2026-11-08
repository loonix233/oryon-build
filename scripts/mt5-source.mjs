/**
 * Arranca el segundo puente de MT5 en modo solo lectura.
 *
 * La cuenta origen se abre con su contraseña de inversor en una copia portable
 * del terminal. Oryon nunca guarda esa contraseña: vive en `.env.source`, que
 * está fuera de git.
 *
 *   npm run mt5:source
 *
 * Si no existe `.mt5-source/terminal64.exe`, se copia la instalación actual de
 * MetaTrader 5 a esa carpeta (unos 350 MB) para no tocar el terminal donde
 * operas.
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function loadEnvFile(name) {
  const path = join(root, name);
  if (!existsSync(path)) return;

  for (const raw of readFileSync(path, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#") || !line.includes("=")) continue;
    const index = line.indexOf("=");
    const key = line.slice(0, index).trim();
    const value = line
      .slice(index + 1)
      .trim()
      .replace(/^["']|["']$/g, "");
    if (!process.env[key]) process.env[key] = value;
  }
}

loadEnvFile(".env");
loadEnvFile(".env.local");
loadEnvFile(".env.source");

const port = process.env.ORYON_SOURCE_BRIDGE_PORT ?? "8766";
const token = process.env.ORYON_BRIDGE_TOKEN ?? "";
const login = process.env.ORYON_SOURCE_LOGIN ?? "";
const password = process.env.ORYON_SOURCE_PASSWORD ?? "";
const server = process.env.ORYON_SOURCE_SERVER ?? "";
const install =
  process.env.ORYON_MT5_INSTALL ?? "C:\\Program Files\\MetaTrader 5";
const terminalPath =
  process.env.ORYON_SOURCE_TERMINAL_PATH ??
  join(root, ".mt5-source", "terminal64.exe");

if (!token) {
  console.error(
    "Falta ORYON_BRIDGE_TOKEN en .env. Es el mismo token que usa Oryon.",
  );
  process.exit(1);
}

if (!login || !password || !server) {
  console.error(
    [
      "Faltan datos de la cuenta origen.",
      "Crea .env.source junto a package.json (puedes copiar .env.source.example) con:",
      "",
      "  ORYON_SOURCE_LOGIN=<cuenta_origen>",
      "  ORYON_SOURCE_PASSWORD=<contraseña_de_inversor>",
      "  ORYON_SOURCE_SERVER=<servidor_exacto>",
      "",
      "La contraseña debe ser la de INVERSOR (solo lectura), no la maestra.",
    ].join("\n"),
  );
  process.exit(1);
}

function ensurePortableTerminal() {
  if (existsSync(terminalPath)) return;

  const sourceExe = join(install, "terminal64.exe");
  if (!existsSync(sourceExe)) {
    console.error(
      `No encuentro MetaTrader 5 en "${install}". Define ORYON_MT5_INSTALL ` +
        "con la carpeta que contiene terminal64.exe.",
    );
    process.exit(1);
  }

  const target = dirname(terminalPath);
  mkdirSync(target, { recursive: true });
  console.log(`Copiando MetaTrader 5 a ${target} (solo la primera vez)…`);

  const result = spawnSync(
    "robocopy",
    [install, target, "/E", "/NFL", "/NDL", "/NJH", "/NJS", "/NP", "/R:1", "/W:1"],
    { stdio: "inherit" },
  );

  // robocopy devuelve 0-7 cuando ha copiado bien; 8 o más es error.
  if (result.status !== null && result.status >= 8) {
    console.error("No se pudo copiar el terminal. Cierra MetaTrader 5 y reinténtalo.");
    process.exit(1);
  }

  if (!existsSync(terminalPath)) {
    console.error(`La copia terminó pero no encuentro ${terminalPath}.`);
    process.exit(1);
  }

  writeFileSync(
    join(target, "portable.flag"),
    "Copia portable gestionada por Oryon. No borrar mientras el espejo esté activo.\n",
  );
}

if (!existsSync(terminalPath)) ensurePortableTerminal();

const env = {
  ...process.env,
  ORYON_BRIDGE_MODE: "source",
  ORYON_BRIDGE_PORT: port,
  ORYON_SOURCE_TERMINAL_PATH: terminalPath,
  ORYON_SOURCE_LOGIN: login,
  ORYON_SOURCE_PASSWORD: password,
  ORYON_SOURCE_SERVER: server,
  ORYON_SOURCE_PORTABLE: "1",
  PYTHONIOENCODING: "utf-8",
};

console.log(`Puente de origen en http://127.0.0.1:${port} (solo lectura).`);
console.log(`Cuenta ${login} · ${server} · terminal ${terminalPath}`);

const child = spawn("python", [join(root, "bridge", "oryon_mt5_bridge.py")], {
  cwd: root,
  env,
  stdio: "inherit",
});

child.on("exit", (code) => process.exit(code ?? 0));
