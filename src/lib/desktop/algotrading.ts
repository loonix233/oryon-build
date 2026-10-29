import { execFile } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { bridgeHealth } from "@/lib/live/bridge";

const run = promisify(execFile);

/**
 * Activa el «Trading algorítmico» de MetaTrader 5.
 *
 * MT5 no expone esta opción por API: solo se puede dejar preparada en
 * `common.ini` antes de abrir el terminal. Por eso, si está apagada, cerramos
 * MT5, ponemos `Enabled=1` y lo volvemos a abrir. Después comprobamos que el
 * puente la vea activa.
 */

interface Result {
  ok: boolean;
  already?: boolean;
  restarted?: boolean;
  error?: string;
}

export function algoTradingSupported(): boolean {
  return !process.env.VERCEL && process.platform === "win32";
}

async function terminalRunning(): Promise<boolean> {
  try {
    const { stdout } = await run("tasklist", [
      "/FI",
      "IMAGENAME eq terminal64.exe",
      "/NH",
    ]);
    return stdout.toLowerCase().includes("terminal64.exe");
  } catch {
    return false;
  }
}

async function closeTerminal(): Promise<void> {
  if (!(await terminalRunning())) return;

  try {
    // Sin /F: envía el cierre normal para que MT5 guarde su estado.
    await run("taskkill", ["/IM", "terminal64.exe", "/T"]);
  } catch {
    // Puede devolver error si ya se cerró.
  }

  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (!(await terminalRunning())) return;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  // Si se resiste, cerramos a la fuerza: es preferible a quedarnos sin bot.
  await run("taskkill", ["/IM", "terminal64.exe", "/T", "/F"]).catch(() => undefined);
  await new Promise((resolve) => setTimeout(resolve, 1_500));
}

/** Deja `[Experts] Enabled=1` en el archivo que lee MT5 al arrancar. */
function writeEnabled(commonIniPath: string): void {
  const raw = readFileSync(commonIniPath, "utf16le");
  const withBom = raw.startsWith("\uFEFF") ? raw : `\uFEFF${raw}`;
  const lines = withBom.split(/\r?\n/);

  const start = lines.findIndex((line) => line.trim() === "[Experts]");
  if (start === -1) {
    lines.push("[Experts]", "Enabled=1");
  } else {
    let replaced = false;
    for (let index = start + 1; index < lines.length; index += 1) {
      const line = lines[index];
      if (line.trim().startsWith("[")) break;
      if (/^\s*Enabled\s*=/.test(line)) {
        lines[index] = "Enabled=1";
        replaced = true;
      }
    }
    if (!replaced) lines.splice(start + 1, 0, "Enabled=1");
  }

  writeFileSync(commonIniPath, lines.join("\r\n"), "utf16le");
}

export async function enableAlgoTrading(): Promise<Result> {
  if (!algoTradingSupported()) {
    return {
      ok: false,
      error:
        "Esta acción solo existe en la app de escritorio con MetaTrader instalado.",
    };
  }

  let health;
  try {
    health = await bridgeHealth();
  } catch {
    return {
      ok: false,
      error:
        "No se pudo contactar con el puente de MT5. Reinicia Oryon para relanzarlo.",
    };
  }

  if (health.terminal.trade_allowed) {
    return { ok: true, already: true };
  }

  const dataPath = health.terminal.data_path;
  if (!dataPath) {
    return {
      ok: false,
      error: "MT5 no ha indicado su carpeta de datos.",
    };
  }

  const commonIni = path.join(dataPath, "config", "common.ini");
  try {
    readFileSync(commonIni);
  } catch {
    return {
      ok: false,
      error: `No encuentro la configuración de MT5 en ${commonIni}.`,
    };
  }

  const wasRunning = await terminalRunning();
  if (wasRunning) {
    await closeTerminal();
  }

  try {
    writeEnabled(commonIni);
  } catch (error) {
    return {
      ok: false,
      error: `No se pudo escribir en common.ini: ${
        error instanceof Error ? error.message : "permiso denegado"
      }`,
    };
  }

  const exe = path.join(health.terminal.path, "terminal64.exe");
  try {
    // Desacoplado: MT5 debe sobrevivir a la petición y a Oryon.
    const { spawn } = await import("node:child_process");
    const child = spawn(exe, [], {
      detached: true,
      stdio: "ignore",
      windowsHide: false,
    });
    child.unref();
  } catch (error) {
    return {
      ok: false,
      error: `No se pudo abrir MT5: ${
        error instanceof Error ? error.message : "error desconocido"
      }`,
    };
  }

  // Esperamos a que el terminal vuelva y vea la opción activa.
  for (let attempt = 0; attempt < 40; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 1_500));
    try {
      const next = await bridgeHealth();
      if (next.terminal.connected && next.terminal.trade_allowed) {
        return { ok: true, restarted: true };
      }
    } catch {
      // El puente tarda unos segundos en reconectar.
    }
  }

  return {
    ok: false,
    restarted: true,
    error:
      "MT5 se reinició, pero sigue con el trading algorítmico apagado. Pulsa el botón «Trading algorítmico» de la barra de herramientas.",
  };
}
