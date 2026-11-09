/**
 * Cliente del dashboard.
 *
 * Los componentes no hablan con MetaTrader 5 directamente: piden el snapshot a
 * `/api/dashboard/positions`. Un único poller comparte los datos entre todas las
 * tarjetas para no multiplicar las peticiones al puente.
 */

import type { DashboardSnapshot } from "@/lib/dashboard/types";

export type DashboardListener = (
  snapshot: DashboardSnapshot | null,
  error: string | null,
) => void;

interface SubscribeOptions {
  magic?: number;
  dailyLossLimitPct?: number;
  intervalMs?: number;
}

const CACHE_KEY = "oryon-dashboard-cache-v1";

const listeners = new Set<DashboardListener>();
let snapshot: DashboardSnapshot | null = null;
let lastError: string | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let inFlight = false;

function readCache(): DashboardSnapshot | null {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DashboardSnapshot>;
    if (
      !Array.isArray(parsed.positions) ||
      !parsed.summary ||
      typeof parsed.updatedAt !== "number"
    ) {
      return null;
    }
    return parsed as DashboardSnapshot;
  } catch {
    return null;
  }
}

function writeCache(value: DashboardSnapshot): void {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(value));
  } catch {
    // Sin localStorage la app sigue funcionando, solo pierde el modo offline.
  }
}
const options: Required<SubscribeOptions> = {
  magic: 0,
  dailyLossLimitPct: 3,
  intervalMs: 5000,
};

async function fetchSnapshot(): Promise<DashboardSnapshot> {
  const params = new URLSearchParams();
  if (options.magic) params.set("magic", String(options.magic));
  params.set("dailyLossLimit", String(options.dailyLossLimitPct));

  const response = await fetch(`/api/dashboard/positions?${params.toString()}`, {
    cache: "no-store",
  });
  const payload = (await response.json().catch(() => null)) as
    | { positions?: DashboardSnapshot["positions"]; summary?: DashboardSnapshot["summary"]; error?: string }
    | null;

  if (!response.ok || !payload?.positions || !payload.summary) {
    const raw = payload?.error ?? "";
    if (/bridge|puente|MetaTrader|ORYON_BRIDGE/i.test(raw)) {
      throw new Error(
        "MetaTrader 5 no está disponible. Abre Oryon en tu PC y comprueba el puente.",
      );
    }
    throw new Error(raw || "No se pudo conectar con MetaTrader 5.");
  }

  return {
    positions: payload.positions,
    summary: payload.summary,
    updatedAt: Date.now(),
  };
}

function notify() {
  listeners.forEach((listener) => listener(snapshot, lastError));
}

async function poll() {
  if (inFlight || listeners.size === 0) return;
  inFlight = true;
  try {
    snapshot = await fetchSnapshot();
    writeCache(snapshot);
    lastError = null;
  } catch (error) {
    lastError =
      error instanceof Error
        ? error.message
        : "No se pudo conectar con MetaTrader 5.";
    const cached = readCache();
    if (cached) {
      snapshot = {
        ...cached,
        offline: true,
        cachedAt: cached.updatedAt,
      };
    }
  } finally {
    inFlight = false;
    notify();
  }
}

function ensureTimer() {
  if (timer) return;
  poll();
  timer = setInterval(poll, Math.max(2000, options.intervalMs));
}

function stopTimer() {
  if (!timer) return;
  clearInterval(timer);
  timer = null;
}

export function subscribeDashboard(
  listener: DashboardListener,
  nextOptions: SubscribeOptions = {},
): () => void {
  if (nextOptions.magic !== undefined) options.magic = nextOptions.magic;
  if (nextOptions.dailyLossLimitPct !== undefined) {
    options.dailyLossLimitPct = nextOptions.dailyLossLimitPct;
  }
  if (nextOptions.intervalMs !== undefined) {
    options.intervalMs = nextOptions.intervalMs;
  }

  listeners.add(listener);
  listener(snapshot, lastError);
  ensureTimer();

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) stopTimer();
  };
}

export function refreshDashboard(): void {
  void poll();
}
