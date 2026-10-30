import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/db";
import { runTesterJob } from "@/lib/desktop/tester";
import { bridgeHealth } from "@/lib/live/bridge";
import { REMOTE_BOT_PREFIX, startBot, stopRemoteBots } from "@/lib/live/bot";
import {
  dataDir,
  isPaired,
  readRunnerCredentials,
  type RunnerCredentials,
} from "@/lib/runner/device";
import { testerRunData, type TesterJobView } from "@/lib/tester/store";

/**
 * Ejecutor remoto.
 *
 * La web no puede operar: MetaTrader 5 solo vive en este PC. Aquí se consulta
 * cada pocos segundos qué quiere ejecutar el navegador, se arranca o se para el
 * piloto y se devuelve el estado real (latido, despliegues, cuenta y
 * estrategias guardadas) para que la web lo muestre.
 *
 * Las credenciales llegan del emparejamiento (`runner.json`) o de las
 * variables `ORYON_RUNNER_URL`/`ORYON_RUNNER_TOKEN`. Sin token no se hace nada.
 */

const POLL_MS = 20_000;
const TIMEOUT_MS = 15_000;

interface RemoteConfig {
  enabled: boolean;
  versionId: string;
  strategyName: string;
  symbols: string[];
  riskPct: number;
  maxDailyLossPct: number;
  updatedAt: string | null;
}

interface AppliedState {
  fingerprint: string;
  config: RemoteConfig | null;
  lastError: string;
}

const globalForRemote = globalThis as unknown as {
  __oryonRemote?: {
    timer?: ReturnType<typeof setInterval>;
    busy?: boolean;
    testerBusy?: boolean;
  };
};
const state = (globalForRemote.__oryonRemote ??= {});

function statePath(): string {
  return path.join(dataDir(), "remote-state.json");
}

async function readState(): Promise<AppliedState> {
  try {
    const raw = await readFile(statePath(), "utf8");
    const parsed = JSON.parse(raw) as Partial<AppliedState>;
    return {
      fingerprint: typeof parsed.fingerprint === "string" ? parsed.fingerprint : "",
      config: (parsed.config ?? null) as RemoteConfig | null,
      lastError: typeof parsed.lastError === "string" ? parsed.lastError : "",
    };
  } catch {
    return { fingerprint: "", config: null, lastError: "" };
  }
}

async function writeState(next: AppliedState): Promise<void> {
  try {
    await mkdir(path.dirname(statePath()), { recursive: true });
    await writeFile(statePath(), JSON.stringify(next, null, 2), "utf8");
  } catch {
    // Si no se puede escribir, el siguiente ciclo volverá a aplicar; no es grave.
  }
}

function fingerprint(config: RemoteConfig): string {
  return [
    config.enabled ? "on" : "off",
    config.versionId,
    [...config.symbols].sort().join(","),
    config.riskPct.toFixed(3),
    config.maxDailyLossPct.toFixed(3),
  ].join("|");
}

async function webFetch(
  credentials: RunnerCredentials,
  pathname: string,
  init: RequestInit = {},
): Promise<Response> {
  return fetch(`${credentials.url}${pathname}`, {
    ...init,
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      Authorization: `Bearer ${credentials.token}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
}

async function pullConfig(credentials: RunnerCredentials): Promise<RemoteConfig> {
  const response = await webFetch(credentials, "/api/runner/pull");
  const payload = (await response.json().catch(() => null)) as
    | { ok?: boolean; error?: string; config?: RemoteConfig }
    | null;
  if (!response.ok || !payload?.ok || !payload.config) {
    throw new Error(payload?.error ?? `La web respondió HTTP ${response.status}.`);
  }
  return payload.config;
}

async function remoteDeployments(userId: string) {
  const rows = await prisma.deployment.findMany({
    where: { userId, botName: { startsWith: REMOTE_BOT_PREFIX } },
    select: {
      id: true,
      symbol: true,
      status: true,
      lastTickAt: true,
      lastError: true,
      riskPct: true,
      orders: {
        where: { status: "open" },
        select: { id: true },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  // El beneficio cerrado se calcula aparte para no traer todo el historial.
  const totals = rows.length
    ? await prisma.liveOrder.groupBy({
        by: ["deploymentId"],
        where: {
          deploymentId: { in: rows.map((row) => row.id) },
          status: "closed",
          pnl: { not: null },
        },
        _sum: { pnl: true },
      })
    : [];
  const closedPnl = new Map(
    totals.map((row) => [row.deploymentId, row._sum.pnl ?? 0]),
  );

  return rows.map((row) => ({
    ...row,
    closedPnl: closedPnl.get(row.id) ?? 0,
  }));
}

/** Aplica lo que pide la web. Devuelve el error si no se pudo. */
async function applyConfig(
  userId: string,
  config: RemoteConfig,
  previous: AppliedState,
): Promise<string> {
  const nextFingerprint = fingerprint(config);
  const running = await remoteDeployments(userId);
  const active = running.filter((row) => row.status === "running");

  if (!config.enabled) {
    if (previous.config?.enabled || active.length > 0) {
      await stopRemoteBots(userId);
    }
    await writeState({ fingerprint: nextFingerprint, config, lastError: "" });
    return "";
  }

  const version = await prisma.strategyVersion.findUnique({
    where: { id: config.versionId },
    select: {
      id: true,
      strategy: { select: { name: true } },
    },
  });
  if (!version) {
    const message =
      "La estrategia elegida en la web ya no existe en este PC. Vuelve a elegirla.";
    await writeState({ fingerprint: previous.fingerprint, config: previous.config, lastError: message });
    return message;
  }

  const expected = new Set(config.symbols.map((symbol) => symbol.toUpperCase()));
  const missing = [...expected].filter(
    (symbol) => !active.some((row) => row.symbol === symbol),
  );

  // Si nada cambió y todos los mercados siguen vivos, no tocamos nada.
  if (
    previous.fingerprint === nextFingerprint &&
    missing.length === 0 &&
    active.length > 0
  ) {
    return "";
  }

  // Un cambio de estrategia, riesgo o mercados reinicia el piloto remoto para
  // no mezclar despliegues viejos con la configuración nueva.
  if (active.length > 0) {
    await stopRemoteBots(userId);
  }

  const result = await startBot({
    userId,
    versionId: config.versionId,
    symbols: config.symbols,
    riskPct: config.riskPct,
    maxDailyLossPct: config.maxDailyLossPct,
    botName: `${REMOTE_BOT_PREFIX}${version.strategy.name}`.slice(0, 80),
  });

  if (!result.ok) {
    // Si el bróker rechaza algún mercado, decirlo: «ninguno se puede operar»
    // a secas no ayuda a corregir la selección.
    const detail = (result.invalid ?? [])
      .map((item) => `${item.symbol}: ${item.reason}`)
      .join(" · ");
    const message = detail
      ? `${result.error} ${detail}.`
      : result.error;
    await writeState({
      fingerprint: previous.fingerprint,
      config: previous.config,
      lastError: message.slice(0, 500),
    });
    return message;
  }

  const failures = [
    ...result.errors.map((item) => `${item.symbol}: ${item.reason}`),
    ...result.invalid.map((item) => `${item.symbol}: ${item.reason}`),
  ].join(" · ");
  await writeState({
    fingerprint: nextFingerprint,
    config,
    lastError: failures.slice(0, 500),
  });
  return failures;
}

async function publishStrategies(userId: string) {
  const strategies = await prisma.strategy.findMany({
    where: { userId, versions: { some: {} } },
    orderBy: { updatedAt: "desc" },
    take: 20,
    select: {
      name: true,
      versions: {
        orderBy: { version: "desc" },
        take: 1,
        select: { id: true, version: true, definition: true },
      },
    },
  });

  return strategies
    .filter((strategy) => strategy.versions.length > 0)
    .map((strategy) => ({
      versionId: strategy.versions[0].id,
      strategyName: strategy.name,
      version: strategy.versions[0].version,
      definition: strategy.versions[0].definition,
    }));
}

async function report(
  userId: string,
  credentials: RunnerCredentials,
  lastError: string,
): Promise<void> {
  const [deployments, strategies] = await Promise.all([
    remoteDeployments(userId),
    publishStrategies(userId),
  ]);

  let account = "";
  let equity = 0;
  let bridgeError = "";
  try {
    const health = await bridgeHealth();
    account = `${health.account.login} · ${health.account.server}`;
    equity = health.account.equity;
  } catch {
    bridgeError = "Sin conexión con MetaTrader 5 en este momento.";
  }

  const response = await webFetch(credentials, "/api/runner/report", {
    method: "POST",
    body: JSON.stringify({
      host: process.env.COMPUTERNAME ?? "PC",
      account,
      equity,
      running: deployments.map((row) => ({
        symbol: row.symbol,
        status: row.status,
        lastTickAt: row.lastTickAt?.toISOString() ?? "",
        openOrders: row.orders.length,
        closedPnl: row.closedPnl,
        lastError: row.lastError,
      })),
      lastError: (lastError || bridgeError).slice(0, 500),
      strategies,
    }),
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(payload?.error ?? `La web respondió HTTP ${response.status}.`);
  }
}

async function pullTesterJob(
  credentials: RunnerCredentials,
): Promise<TesterJobView | null> {
  const response = await webFetch(credentials, "/api/runner/pull?tester=1");
  const payload = (await response.json().catch(() => null)) as
    | { ok?: boolean; job?: TesterJobView | null; error?: string }
    | null;
  if (!response.ok || !payload?.ok) {
    throw new Error(payload?.error ?? `La web respondió HTTP ${response.status}.`);
  }
  return payload.job ?? null;
}

async function reportTester(
  credentials: RunnerCredentials,
  jobId: string,
  result: Awaited<ReturnType<typeof runTesterJob>>,
): Promise<void> {
  const response = await webFetch(credentials, "/api/runner/report", {
    method: "POST",
    body: JSON.stringify({
      tester: {
        jobId,
        ok: result.ok,
        error: result.error,
        report: result.report,
        reportHtml: result.reportHtml,
      },
    }),
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(payload?.error ?? `La web respondió HTTP ${response.status}.`);
  }
}

/**
 * Procesa una prueba de la base local. El PC también puede probar las
 * estrategias que se guardan desde su propia ventana, sin pasar por Vercel.
 */
async function runLocalTesterJob(): Promise<void> {
  await prisma.testerJob.updateMany({
    where: {
      status: "running",
      startedAt: { lt: new Date(Date.now() - 25 * 60 * 1000) },
    },
    data: {
      status: "queued",
      startedAt: null,
      lastError: "La prueba anterior no terminó; se vuelve a intentar.",
    },
  });

  const job = await prisma.testerJob.findFirst({
    where: { status: "queued" },
    orderBy: { requestedAt: "asc" },
    select: { id: true, definition: true, params: true },
  });
  if (!job) return;

  await prisma.testerJob.update({
    where: { id: job.id },
    data: { status: "running", startedAt: new Date(), lastError: "" },
  });

  const result = await runTesterJob({
    id: job.id,
    definition: job.definition,
    params: job.params,
  });

  if (!result.ok || !result.report) {
    await prisma.testerJob.update({
      where: { id: job.id },
      data: {
        status: "error",
        finishedAt: new Date(),
        lastError: (result.error || "La prueba falló sin detalle.").slice(0, 1_500),
      },
    });
    return;
  }

  const params = job.params as { model?: unknown } | null;
  const data = testerRunData(
    result.report,
    result.reportHtml,
    typeof params?.model === "string" ? params.model : "",
  );

  await prisma.$transaction([
    prisma.testerRun.upsert({
      where: { jobId: job.id },
      create: { jobId: job.id, ...data },
      update: data,
    }),
    prisma.testerJob.update({
      where: { id: job.id },
      data: { status: "done", finishedAt: new Date(), lastError: "" },
    }),
  ]);
}

/**
 * Una prueba a la vez: dos terminales de MT5 sobre la misma carpeta portátil se
 * pisarían. Primero se atiende la cola de la web y, si está vacía, la local.
 */
async function pumpTester(credentials: RunnerCredentials): Promise<void> {
  if (state.testerBusy) return;
  state.testerBusy = true;

  try {
    const job = await pullTesterJob(credentials).catch(() => null);
    if (job) {
      const result = await runTesterJob({
        id: job.id,
        definition: job.definition,
        params: job.params,
      });
      await reportTester(credentials, job.id, result).catch(() => undefined);
      return;
    }

    await runLocalTesterJob();
  } catch {
    // El siguiente ciclo lo reintenta. Un fallo de prueba no para el piloto.
  } finally {
    state.testerBusy = false;
  }
}

async function cycle(): Promise<void> {
  if (state.busy) return;
  state.busy = true;

  try {
    // Sin emparejar no hay nada que preguntar ni que contar.
    const credentials = await readRunnerCredentials();
    if (!isPaired(credentials)) return;

    const user = await prisma.user.findFirst({
      select: { id: true },
      orderBy: { createdAt: "asc" },
    });
    if (!user) return;

    const previous = await readState();
    let lastError = previous.lastError;

    try {
      const config = await pullConfig(credentials);
      lastError = await applyConfig(user.id, config, previous);
    } catch (error) {
      lastError =
        error instanceof Error ? error.message : "No se pudo consultar la web.";
    }

    await report(user.id, credentials, lastError);

    // La prueba va en paralelo: el latido y el piloto no esperan a MT5.
    void pumpTester(credentials);
  } catch {
    // Sin red o sin base: el siguiente ciclo lo reintenta.
  } finally {
    state.busy = false;
  }
}

/** Fuerza un ciclo inmediato (por ejemplo, justo después de emparejar). */
export function nudgeRemoteRunner(): void {
  void cycle();
}

/**
 * Arranca el bucle del ejecutor remoto. Se llama desde `instrumentation.ts`,
 * fuera del contexto de una petición, para que siga vivo con la ventana
 * minimizada. Si el PC aún no está emparejado, los ciclos no hacen nada hasta
 * que lo esté (no hace falta reiniciar la app).
 */
export function startRemoteRunner(): void {
  if (process.env.VERCEL) return;
  if (state.timer) return;

  // Un primer ciclo suave: deja que el puente de MT5 termine de arrancar.
  state.timer = setInterval(() => {
    void cycle();
  }, POLL_MS);
  state.timer.unref?.();
  setTimeout(() => {
    void cycle();
  }, 5_000).unref?.();
}
