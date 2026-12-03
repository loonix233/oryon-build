import { execFile, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import net from "node:net";
import {
  mkdir,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { dataDir } from "@/lib/runner/device";
import { validateStrategy } from "@/lib/strategy/schema";
import { exportToMql5 } from "@/lib/strategy/mql5";
import {
  normalizeTesterParams,
  parseTesterReport,
  TESTER_MODELS,
  TESTER_PERIOD,
  type TesterReport,
} from "@/lib/strategy/tester";

/**
 * Ejecutor del Strategy Tester en este PC.
 *
 * Se usa un terminal portátil aparte (`%APPDATA%/Oryon/mt5-tester`) para no
 * tocar el MetaTrader que está operando en demo. El flujo es el mismo que haría
 * una persona: escribir el EA, compilarlo con MetaEditor, lanzar el terminal
 * con un `.ini` y leer el informe HTML.
 *
 * No hay API del Strategy Tester: por eso el trabajo se hace con procesos y se
 * espera a que el terminal se cierre solo (`ShutdownTerminal=1`).
 */

const RUN_TIMEOUT_MS = 20 * 60 * 1000;

export function testerDir(): string {
  return (
    process.env.ORYON_TESTER_DIR ?? path.join(dataDir(), "mt5-tester")
  );
}

function safeId(value: string): string {
  const clean = value.replace(/[^a-zA-Z0-9]/g, "").slice(0, 16);
  return clean || `job${Date.now()}`;
}

function terminalPath(): string {
  return path.join(testerDir(), "terminal64.exe");
}

function metaEditorPath(): string {
  return path.join(testerDir(), "MetaEditor64.exe");
}

function iniDate(value: string): string {
  return value.replace(/-/g, ".");
}

function decodeText(buffer: Buffer): string {
  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    return buffer.subarray(2).toString("utf16le");
  }
  if (buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
    return buffer.subarray(3).toString("utf8");
  }
  const utf8 = buffer.toString("utf8");
  // Los informes de MT5 suelen ser UTF-16LE sin BOM en algunas builds.
  const zeroes = (utf8.match(/\u0000/g) ?? []).length;
  return zeroes > utf8.length / 4 ? buffer.toString("utf16le") : utf8;
}

function runProcess(
  command: string,
  args: string[],
  timeoutMs: number,
): Promise<{ code: number | null; timedOut: boolean }> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      windowsHide: true,
      stdio: "ignore",
    });

    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      if (child.pid) {
        spawn("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
          windowsHide: true,
          stdio: "ignore",
        });
      }
      resolve({ code: null, timedOut: true });
    }, timeoutMs);

    child.on("error", (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(error);
    });

    child.on("exit", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ code, timedOut: false });
    });
  });
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

/** ¿Hay algo escuchando en ese puerto de loopback? */
function portInUse(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect({ host: "127.0.0.1", port });
    const finish = (value: boolean) => {
      socket.removeAllListeners();
      socket.destroy();
      resolve(value);
    };
    socket.setTimeout(800);
    socket.once("connect", () => finish(true));
    socket.once("timeout", () => finish(false));
    socket.once("error", () => finish(false));
  });
}

function runTool(command: string, args: string[]): Promise<string> {
  return new Promise((resolve) => {
    execFile(command, args, { windowsHide: true }, (error, stdout) => {
      resolve(error ? "" : String(stdout));
    });
  });
}

/** Nombre del proceso que escucha en un puerto (vacío si no se sabe). */
async function portOwner(port: number): Promise<string> {
  const netstat = await runTool("netstat", ["-ano"]);
  const line = netstat
    .split(/\r?\n/)
    .find((entry) => entry.includes(`:${port}`) && /LISTENING/i.test(entry));
  const pid = line?.trim().split(/\s+/).pop();
  if (!pid) return "";
  const list = await runTool("tasklist", [
    "/FI",
    `PID eq ${pid}`,
    "/FO",
    "CSV",
    "/NH",
  ]);
  return (list.match(/"([^"]+)"/)?.[1] ?? "").toLowerCase();
}

async function readTail(file: string, max = 2_000): Promise<string> {
  try {
    const text = decodeText(await readFile(file));
    return text.slice(-max);
  } catch {
    return "";
  }
}

async function newestTesterLog(): Promise<string> {
  try {
    const dir = path.join(testerDir(), "Tester", "logs");
    const files = await readdir(dir);
    const logs = files.filter((name) => name.endsWith(".log")).sort();
    if (logs.length === 0) return "";
    return readTail(path.join(dir, logs[logs.length - 1]), 2_500);
  } catch {
    return "";
  }
}

/** Mata el terminal de pruebas de una ejecución anterior si quedó colgado. */
async function releaseLock(lockPath: string): Promise<void> {
  try {
    const raw = await readFile(lockPath, "utf8");
    const pid = Number((JSON.parse(raw) as { pid?: unknown }).pid);
    if (Number.isFinite(pid) && pid > 0) {
      try {
        process.kill(pid, 0);
        await runProcess("taskkill", ["/PID", String(pid), "/T", "/F"], 15_000);
      } catch {
        // El proceso ya no existe.
      }
    }
  } catch {
    // Sin candado o ilegible: no hay nada que liberar.
  }
  await rm(lockPath, { force: true }).catch(() => undefined);
}

async function compileEa(
  source: string,
  logPath: string,
): Promise<{ ok: boolean; error: string }> {
  await rm(logPath, { force: true }).catch(() => undefined);

  const result = await runProcess(
    metaEditorPath(),
    ["/portable", `/compile:${source}`, `/log:${logPath}`],
    180_000,
  );

  // MetaEditor devuelve 1 incluso cuando compila bien; manda el log.
  let log = "";
  for (let attempt = 0; attempt < 20 && !log; attempt += 1) {
    await sleep(150);
    log = await readTail(logPath, 6_000);
  }

  if (result.timedOut) {
    return { ok: false, error: "MetaEditor no terminó de compilar a tiempo." };
  }
  if (!log) {
    return {
      ok: false,
      error: "MetaEditor no dejó log de compilación. ¿Está instalado el terminal de pruebas?",
    };
  }

  const summary = log.match(/Result:\s*(\d+)\s*errors?,\s*(\d+)\s*warnings?/i);
  if (summary && Number(summary[1]) === 0) return { ok: true, error: "" };

  const errors = log
    .split(/\r?\n/)
    .filter((line) => /error/i.test(line) && !/Result:/i.test(line))
    .slice(-6)
    .join(" · ");

  return {
    ok: false,
    error: `El EA no compiló. ${errors || log.slice(-800)}`.slice(0, 1_500),
  };
}

export interface TesterJobInput {
  id: string;
  definition: unknown;
  params: unknown;
}

export interface TesterExecution {
  ok: boolean;
  error: string;
  report: TesterReport | null;
  reportHtml: string;
}

/**
 * Ejecuta una prueba completa. Siempre devuelve un resultado: los errores se
 * cuentan a la web en vez de lanzar, porque el runner debe seguir vivo.
 */
export async function runTesterJob(
  job: TesterJobInput,
): Promise<TesterExecution> {
  const dir = testerDir();
  const terminal = terminalPath();
  const editor = metaEditorPath();

  if (!existsSync(terminal) || !existsSync(editor)) {
    return {
      ok: false,
      error:
        "El terminal de pruebas de MetaTrader 5 no está instalado en este PC. " +
        "Copia MetaTrader 5 en %APPDATA%/Oryon/mt5-tester o define ORYON_TESTER_DIR.",
      report: null,
      reportHtml: "",
    };
  }

  const validation = validateStrategy(job.definition);
  if (!validation.ok) {
    return {
      ok: false,
      error: `La estrategia guardada no es válida: ${validation.errors.join(" · ")}`,
      report: null,
      reportHtml: "",
    };
  }

  // El agente local del Strategy Tester usa el puerto 3000. Si otro programa
  // (un servidor de desarrollo, por ejemplo) lo ocupa, MT5 no puede
  // autenticarlo: acaba con «authorization error» y un informe vacío.
  if (await portInUse(3000)) {
    const owner = await portOwner(3000);
    if (!owner.includes("metatester")) {
      return {
        ok: false,
        error:
          `El puerto 3000 está ocupado${owner ? ` por ${owner}` : ""}. ` +
          "MetaTrader lo necesita para el agente del Strategy Tester: " +
          "cierra ese programa y vuelve a lanzar la prueba.",
        report: null,
        reportHtml: "",
      };
    }
  }

  const strategy = validation.strategy;
  const params = normalizeTesterParams(job.params, strategy);
  const id = safeId(job.id);
  const expertsDir = path.join(dir, "MQL5", "Experts", "Oryon");
  const testerOutput = path.join(dir, "Tester");
  const logsDir = path.join(dir, "logs");
  const sourcePath = path.join(expertsDir, `oryon_tester_${id}.mq5`);
  const compileLog = path.join(logsDir, `tester_${id}.log`);
  const iniPath = path.join(dir, `oryon_tester_${id}.ini`);
  const reportBase = `oryon_tester_${id}`;
  const reportPath = path.join(testerOutput, `${reportBase}.htm`);
  const lockPath = path.join(dir, "tester.lock");

  await Promise.all([
    mkdir(expertsDir, { recursive: true }),
    mkdir(testerOutput, { recursive: true }),
    mkdir(logsDir, { recursive: true }),
  ]);

  // Si quedó un terminal de pruebas de una ejecución anterior, se cierra.
  await releaseLock(lockPath);
  await rm(reportPath, { force: true }).catch(() => undefined);

  const exported = exportToMql5({
    ...strategy,
    timeframe: params.timeframe,
  });
  await writeFile(sourcePath, exported.code, "utf8");

  const compiled = await compileEa(sourcePath, compileLog);
  if (!compiled.ok) {
    return {
      ok: false,
      error: compiled.error,
      report: null,
      reportHtml: "",
    };
  }

  const ini = [
    "[Tester]",
    `Expert=Oryon\\${reportBase}`,
    `Symbol=${params.symbol}`,
    `Period=${TESTER_PERIOD[params.timeframe]}`,
    `Model=${TESTER_MODELS[params.model]}`,
    "Optimization=0",
    `FromDate=${iniDate(params.fromDate)}`,
    `ToDate=${iniDate(params.toDate)}`,
    "ForwardMode=0",
    `Deposit=${params.deposit}`,
    `Currency=${params.currency}`,
    `Leverage=${params.leverage}`,
    "ExecutionMode=0",
    "Visual=0",
    "ShutdownTerminal=1",
    `Report=Tester\\${reportBase}`,
    "ReplaceReport=1",
    "",
  ].join("\r\n");

  await writeFile(iniPath, Buffer.from(`\uFEFF${ini}`, "utf16le"));

  const startedAt = new Date().toISOString();
  await writeFile(
    lockPath,
    JSON.stringify({ pid: 0, startedAt, jobId: job.id }),
    "utf8",
  );

  // El terminal se lanza en modo portátil para que use esta carpeta y no la
  // instalación que está operando en demo.
  const child = spawn(terminal, ["/portable", `/config:${iniPath}`], {
    windowsHide: true,
    stdio: "ignore",
    cwd: dir,
  });

  await writeFile(
    lockPath,
    JSON.stringify({
      pid: child.pid ?? 0,
      startedAt,
      jobId: job.id,
    }),
    "utf8",
  ).catch(() => undefined);

  const exit = await new Promise<{ code: number | null; timedOut: boolean }>(
    (resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        if (child.pid) {
          spawn("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
            windowsHide: true,
            stdio: "ignore",
          });
        }
        resolve({ code: null, timedOut: true });
      }, RUN_TIMEOUT_MS);

      child.on("error", (error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(error);
      });
      child.on("exit", (code) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({ code, timedOut: false });
      });
    },
  ).catch((error: unknown) => {
    return {
      code: null,
      timedOut: false,
      spawnError: error instanceof Error ? error.message : String(error),
    };
  });

  if ("spawnError" in exit) {
    await releaseLock(lockPath);
    return {
      ok: false,
      error: `No se pudo lanzar el terminal de pruebas: ${exit.spawnError}`,
      report: null,
      reportHtml: "",
    };
  }

  if (exit.timedOut) {
    await releaseLock(lockPath);
    return {
      ok: false,
      error:
        "La prueba superó el tiempo máximo (20 minutos). Puede que el terminal " +
        "esté descargando historial o esperando el inicio de sesión.",
      report: null,
      reportHtml: "",
    };
  }

  // El informe puede tardar un instante en escribirse después de cerrar.
  let html = "";
  for (let attempt = 0; attempt < 30 && !html; attempt += 1) {
    await sleep(500);
    try {
      const info = await stat(reportPath);
      if (info.size > 0) html = decodeText(await readFile(reportPath));
    } catch {
      // Todavía no existe.
    }
  }

  await releaseLock(lockPath);

  if (!html) {
    const testerLog = await newestTesterLog();
    const hint =
      exit.code === 0
        ? "El terminal cerró pero no generó informe."
        : `El terminal cerró con código ${exit.code} sin informe.`;
    return {
      ok: false,
      error: `${hint} Revisa que el símbolo ${params.symbol} exista en el bróker. ${testerLog}`
        .replace(/\s+/g, " ")
        .slice(0, 1_500),
      report: null,
      reportHtml: "",
    };
  }

  const report = parseTesterReport(html);
  if (!report.symbol) {
    return {
      ok: false,
      error:
        "El informe se generó pero no se pudo leer. Puede ser un formato de MT5 distinto.",
      report: null,
      reportHtml: "",
    };
  }

  // Los archivos intermedios ya no hacen falta; el informe se guarda en la web.
  await Promise.all([
    rm(sourcePath, { force: true }).catch(() => undefined),
    rm(sourcePath.replace(/\.mq5$/i, ".ex5"), { force: true }).catch(() => undefined),
    rm(iniPath, { force: true }).catch(() => undefined),
    rm(compileLog, { force: true }).catch(() => undefined),
  ]);

  return {
    ok: true,
    error: "",
    report,
    reportHtml: html.slice(0, 2_000_000),
  };
}

/** Comprueba que el terminal portátil está listo sin lanzar una prueba. */
export async function testerHealth(): Promise<{
  ready: boolean;
  dir: string;
  error: string;
}> {
  const dir = testerDir();
  const ready = existsSync(terminalPath()) && existsSync(metaEditorPath());
  return {
    ready,
    dir,
    error: ready
      ? ""
      : "Falta el terminal portátil de pruebas en " + dir + ".",
  };
}
