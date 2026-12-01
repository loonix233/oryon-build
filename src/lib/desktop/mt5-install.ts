import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { exportToMql5 } from "@/lib/strategy/mql5";
import type { Strategy } from "@/lib/strategy/schema";

/**
 * Instala una estrategia de Oryon dentro del MetaTrader 5 que usa el usuario.
 *
 * El Strategy Tester propio depende de un agente local que en algunos PCs no
 * autentica; el camino fiable es dejar el EA en `MQL5/Experts/Oryon` del
 * terminal real y compilarlo con su MetaEditor. Desde ahí aparece en el
 * Navegador y se puede probar u operar como cualquier EA.
 */

interface LiveTerminal {
  /** Carpeta de datos: %APPDATA%/MetaQuotes/Terminal/<hash> */
  dataDir: string;
  /** Carpeta de instalación: C:/Program Files/MetaTrader 5 */
  installDir: string;
}

function decodeOrigin(buffer: Buffer): string {
  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    return buffer.subarray(2).toString("utf16le").trim();
  }
  return buffer.toString("utf8").replace(/^\uFEFF/, "").trim();
}

async function mtime(target: string): Promise<number> {
  try {
    return (await stat(target)).mtimeMs;
  } catch {
    return 0;
  }
}

/** Busca el terminal de MT5 del usuario (el que tiene cuenta y gráficos). */
export async function findLiveTerminal(): Promise<LiveTerminal | null> {
  if (process.platform !== "win32") return null;
  const base =
    process.env.APPDATA ??
    path.join(os.homedir(), "AppData", "Roaming", "MetaQuotes", "Terminal");
  const root = process.env.APPDATA
    ? path.join(process.env.APPDATA, "MetaQuotes", "Terminal")
    : base;
  let entries: string[] = [];
  try {
    entries = await readdir(root);
  } catch {
    return null;
  }

  let best: { terminal: LiveTerminal; score: number } | null = null;
  for (const entry of entries) {
    const dataDir = path.join(root, entry);
    const originPath = path.join(dataDir, "origin.txt");
    const experts = path.join(dataDir, "MQL5", "Experts");
    if (!existsSync(experts) || !existsSync(originPath)) continue;
    let installDir = "";
    try {
      installDir = decodeOrigin(await readFile(originPath));
    } catch {
      continue;
    }
    if (!existsSync(path.join(installDir, "terminal64.exe"))) continue;
    // El terminal en uso es el que más ha tocado sus logs.
    const score = await mtime(path.join(dataDir, "logs"));
    if (!best || score > best.score) {
      best = { terminal: { dataDir, installDir }, score };
    }
  }
  return best?.terminal ?? null;
}

export interface InstallResult {
  ok: boolean;
  message: string;
  path?: string;
  compiled?: boolean;
  error?: string;
}

function slug(value: string): string {
  const clean = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
    .slice(0, 50);
  return clean || "estrategia";
}

function runEditor(command: string, args: string[], timeoutMs: number) {
  return new Promise<{ code: number | null; timedOut: boolean }>((resolve) => {
    const child = spawn(command, args, { windowsHide: true, stdio: "ignore" });
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      spawn("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
        windowsHide: true,
        stdio: "ignore",
      });
      resolve({ code: null, timedOut: true });
    }, timeoutMs);
    child.on("error", () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ code: null, timedOut: false });
    });
    child.on("exit", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ code, timedOut: false });
    });
  });
}

/**
 * Escribe el EA en el terminal del usuario y lo compila. Devuelve la ruta para
 * que la interfaz diga exactamente dónde está.
 */
export async function installStrategyInMt5(
  strategy: Strategy,
  version: number,
): Promise<InstallResult> {
  const terminal = await findLiveTerminal();
  if (!terminal) {
    return {
      ok: false,
      message:
        "No encuentro el MetaTrader 5 instalado en este PC. Instálalo o abre el terminal una vez.",
      error: "MT5 no encontrado",
    };
  }

  const exported = exportToMql5(strategy);
  const fileName = `${slug(strategy.name)}-v${version}.mq5`;
  const folder = path.join(terminal.dataDir, "MQL5", "Experts", "Oryon");
  const target = path.join(folder, fileName);
  await mkdir(folder, { recursive: true });
  await writeFile(target, exported.code, "utf8");

  const editor = path.join(terminal.installDir, "MetaEditor64.exe");
  const logPath = path.join(folder, `${slug(strategy.name)}-v${version}.log`);
  let compiled = false;
  let compileError = "";

  if (existsSync(editor)) {
    const result = await runEditor(
      editor,
      [`/compile:${target}`, `/log:${logPath}`],
      120_000,
    );
    // MetaEditor devuelve 1 aunque compile bien: manda el log.
    let log = "";
    for (let attempt = 0; attempt < 20 && !log; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 150));
      try {
        log = await readFile(logPath, "utf16le");
      } catch {
        // Todavía no hay log.
      }
    }
    const summary = log.match(/Result:\s*(\d+)\s*errors?,\s*(\d+)\s*warnings?/i);
    compiled = Boolean(summary) && Number(summary?.[1]) === 0;
    if (!compiled) {
      compileError = result.timedOut
        ? "MetaEditor no terminó de compilar a tiempo."
        : log
            .split(/\r?\n/)
            .filter((line) => /error/i.test(line) && !/Result:/i.test(line))
            .slice(-3)
            .join(" · ") || "No se pudo confirmar la compilación.";
    }
  } else {
    compileError = "No encuentro MetaEditor64.exe; el .mq5 se ha copiado sin compilar.";
  }

  const riskPct =
    strategy.risk.sizingMode === "riskPct"
      ? (strategy.risk.riskPerTradePct ?? 1)
      : strategy.risk.positionSizePct;
  const warning =
    riskPct > 5
      ? ` Aviso: la estrategia está configurada al ${riskPct}% del equity por operación; bájalo en las propiedades del EA antes de operar en real.`
      : "";

  return {
    ok: true,
    compiled,
    path: target,
    message: compiled
      ? `EA instalado en MT5. Abre MetaTrader → Navegador → Expert Advisors → Oryon y arrástralo a un gráfico o al Strategy Tester.${warning}`
      : `EA copiado en ${target}. ${compileError}${warning}`,
    error: compiled ? undefined : compileError,
  };
}
