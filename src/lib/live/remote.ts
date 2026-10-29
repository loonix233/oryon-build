import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/db";
import { bridgeHealth } from "@/lib/live/bridge";
import { REMOTE_BOT_PREFIX, startBot, stopRemoteBots } from "@/lib/live/bot";
import {
  dataDir,
  isPaired,
  readRunnerCredentials,
  type RunnerCredentials,
} from "@/lib/runner/device";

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
  __oryonRemote?: { timer?: ReturnType<typeof setInterval>; busy?: boolean };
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
