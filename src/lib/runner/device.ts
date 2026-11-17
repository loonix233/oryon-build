import { mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

/**
 * Credenciales del PC que ejecuta los bots.
 *
 * Viven en la carpeta de datos de la app (`%APPDATA%/Oryon` en Windows), no en
 * el repositorio. Se crean al emparejar el PC desde la web y a partir de ahí el
 * servidor local las usa para preguntar qué debe ejecutar.
 */
export const DEFAULT_RUNNER_URL = "https://oryon-six.vercel.app";

export interface RunnerCredentials {
  url: string;
  token: string;
}

export function dataDir(): string {
  if (process.env.ORYON_DATA_DIR) return process.env.ORYON_DATA_DIR;
  const base = process.env.APPDATA ?? process.env.HOME ?? process.cwd();
  return path.join(base, "Oryon");
}

export function runnerFilePath(): string {
  return path.join(dataDir(), "runner.json");
}

/**
 * Las variables de entorno mandan (así se puede fijar un token a mano); si no
 * hay, se usa lo que se guardó al emparejar.
 */
export async function readRunnerCredentials(): Promise<RunnerCredentials> {
  const envUrl = (process.env.ORYON_RUNNER_URL ?? "").trim();
  const envToken = (process.env.ORYON_RUNNER_TOKEN ?? "").trim();

  let saved: { url?: unknown; token?: unknown } = {};
  try {
    saved = JSON.parse(await readFile(runnerFilePath(), "utf8")) as {
      url?: unknown;
      token?: unknown;
    };
  } catch {
    // Todavía no hay emparejamiento.
  }

  const url = (
    envUrl ||
    (typeof saved.url === "string" ? saved.url : "") ||
    DEFAULT_RUNNER_URL
  ).replace(/\/+$/, "");
  const token =
    envToken || (typeof saved.token === "string" ? saved.token.trim() : "");

  return { url, token };
}

export async function writeRunnerCredentials(
  credentials: RunnerCredentials,
): Promise<void> {
  await mkdir(dataDir(), { recursive: true });
  await writeFile(
    runnerFilePath(),
    JSON.stringify(
      {
        url: credentials.url,
        token: credentials.token,
        host: os.hostname(),
        pairedAt: new Date().toISOString(),
      },
      null,
      2,
    ),
    { encoding: "utf8", mode: 0o600 },
  );
}

export function isPaired(credentials: RunnerCredentials): boolean {
  return credentials.token.length >= 24;
}
