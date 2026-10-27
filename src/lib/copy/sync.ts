import { prisma } from "@/lib/db";
import { parseSignalsPage, type ParsedSignal } from "@/lib/copy/parse";
import { isCandidate, riskLevel, signalScore } from "@/lib/copy/score";

const LIST_URL = "https://www.mql5.com/es/signals/mt5/list";
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36 Oryon/0.1";

export const MAX_PAGES = 57;
export const DEFAULT_PAGES = 12;

interface SyncState {
  running: boolean;
  startedAt: number | null;
  lastFinishedAt: number | null;
}

const globalForSync = globalThis as unknown as { __oryonSignalSync?: SyncState };
const state: SyncState =
  globalForSync.__oryonSignalSync ??
  (globalForSync.__oryonSignalSync = {
    running: false,
    startedAt: null,
    lastFinishedAt: null,
  });

/** Evita machacar MQL5 con pulsaciones repetidas del botón. */
const COOLDOWN_MS = 20_000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchPage(page: number): Promise<string> {
  const response = await fetch(`${LIST_URL}/page${page}`, {
    headers: {
      "User-Agent": USER_AGENT,
      "Accept-Language": "es-ES,es;q=0.9",
      Accept: "text/html,application/xhtml+xml",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(25_000),
  });

  if (!response.ok) {
    throw new Error(`MQL5 respondió HTTP ${response.status} en la página ${page}.`);
  }
  return response.text();
}

export interface SyncResult {
  pages: number;
  fetched: number;
  saved: number;
  candidates: number;
  errors: string[];
}

export async function syncSignals(options?: {
  pages?: number;
  delayMs?: number;
}): Promise<SyncResult> {
  if (state.running) {
    throw new Error("Ya hay una actualización en curso. Espera a que termine.");
  }

  if (
    state.lastFinishedAt !== null &&
    Date.now() - state.lastFinishedAt < COOLDOWN_MS
  ) {
    const seconds = Math.ceil(
      (COOLDOWN_MS - (Date.now() - state.lastFinishedAt)) / 1000,
    );
    throw new Error(
      `Acabas de actualizar el catálogo. Espera ${seconds} s para volver a leer MQL5.`,
    );
  }

  const pages = Math.min(
    MAX_PAGES,
    Math.max(1, Math.round(options?.pages ?? DEFAULT_PAGES)),
  );
  const delayMs = options?.delayMs ?? 350;

  state.running = true;
  state.startedAt = Date.now();

  const errors: string[] = [];
  let fetched = 0;
  let saved = 0;
  let candidates = 0;

  try {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    for (let page = 1; page <= pages; page += 1) {
      let parsed: ParsedSignal[] = [];
      try {
        parsed = parseSignalsPage(await fetchPage(page));
      } catch (error) {
        errors.push(
          error instanceof Error ? error.message : `Fallo en la página ${page}.`,
        );
        // Si la primera página falla, no tiene sentido seguir.
        if (page === 1) break;
        continue;
      }

      fetched += parsed.length;

      for (const signal of parsed) {
        const metrics = {
          monthlyPct: signal.monthlyPct,
          growthPct: signal.growthPct,
          profitFactor: signal.profitFactor,
          weeks: signal.weeks,
          trades: signal.trades,
          winPct: signal.winPct,
          activityPct: signal.activityPct,
          drawdownPct: signal.drawdownPct,
          subscribers: signal.subscribers,
        };

        const score = signalScore(metrics);
        const risk = riskLevel(metrics);
        if (isCandidate(metrics)) candidates += 1;

        const data = {
          name: signal.name,
          author: signal.author,
          url: signal.url,
          priceUsd: signal.priceUsd,
          growthPct: signal.growthPct,
          monthlyPct: signal.monthlyPct,
          subscribers: signal.subscribers,
          fundsUsd: signal.fundsUsd,
          balanceUsd: signal.balanceUsd,
          weeks: signal.weeks,
          expertsPct: signal.expertsPct,
          trades: signal.trades,
          winPct: signal.winPct,
          activityPct: signal.activityPct,
          profitFactor: signal.profitFactor,
          payoffUsd: signal.payoffUsd,
          drawdownPct: signal.drawdownPct,
          leverage: signal.leverage,
          realAccount: signal.realAccount,
          score,
          riskLevel: risk,
          lastSeenAt: new Date(),
        };

        await prisma.copySignal.upsert({
          where: { id: signal.id },
          create: { id: signal.id, ...data },
          update: data,
        });
        saved += 1;

        const snapshot = await prisma.copySignalSnapshot.findFirst({
          where: { signalId: signal.id, capturedAt: { gte: startOfDay } },
          select: { id: true },
        });
        if (!snapshot) {
          await prisma.copySignalSnapshot.create({
            data: {
              signalId: signal.id,
              growthPct: signal.growthPct,
              monthlyPct: signal.monthlyPct,
              drawdownPct: signal.drawdownPct,
              subscribers: signal.subscribers,
              trades: signal.trades,
            },
          });
        }
      }

      if (page < pages) await sleep(delayMs);
    }

    if (fetched === 0) {
      throw new Error(
        errors[0] ?? "No se pudo leer ninguna señal de MQL5. Inténtalo más tarde.",
      );
    }

    return { pages, fetched, saved, candidates, errors };
  } finally {
    state.running = false;
    state.startedAt = null;
    state.lastFinishedAt = Date.now();
  }
}

export function syncStatus(): {
  running: boolean;
  startedAt: number | null;
  lastFinishedAt: number | null;
} {
  return {
    running: state.running,
    startedAt: state.startedAt,
    lastFinishedAt: state.lastFinishedAt,
  };
}
