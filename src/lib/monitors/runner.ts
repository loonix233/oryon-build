import { Prisma } from "@prisma/client";
import { runBacktest } from "@/lib/backtest/engine";
import { heavyQueue } from "@/lib/jobs/heavy-queue";
import { loadCandles } from "@/lib/market/data";
import { ensureTradingFeatureSchema } from "@/lib/persistence/feature-schema";
import { notifyMonitorAlert } from "@/lib/notifications/events";
import { classifyRegime } from "@/lib/monitors/regime";
import { prisma } from "@/lib/db";
import { logWarn } from "@/lib/observability/logger";
import { validateStrategy } from "@/lib/strategy/schema";

export type MonitorFrequency = "daily" | "weekly";

export function nextRunAt(input: {
  frequency: string;
  hourUtc: number;
  weekday: number;
}, from = new Date()): Date {
  const frequency: MonitorFrequency =
    input.frequency === "weekly" ? "weekly" : "daily";
  const hour = Math.min(23, Math.max(0, Math.trunc(input.hourUtc)));
  const weekday = Math.min(7, Math.max(1, Math.trunc(input.weekday)));
  const candidate = new Date(
    Date.UTC(
      from.getUTCFullYear(),
      from.getUTCMonth(),
      from.getUTCDate(),
      hour,
      0,
      0,
      0,
    ),
  );

  if (frequency === "weekly") {
    const iso = candidate.getUTCDay() === 0 ? 7 : candidate.getUTCDay();
    const delta = (weekday - iso + 7) % 7;
    candidate.setUTCDate(candidate.getUTCDate() + delta);
    if (candidate.getTime() <= from.getTime()) {
      candidate.setUTCDate(candidate.getUTCDate() + 7);
    }
    return candidate;
  }

  if (candidate.getTime() <= from.getTime()) {
    candidate.setUTCDate(candidate.getUTCDate() + 1);
  }
  return candidate;
}

export interface MonitorRunSummary {
  runId: string | null;
  monitorId: string;
  status: "ok" | "alert" | "error";
  regime: string;
  previousRegime: string;
  regimeChanged: boolean;
  summary: string;
}

interface MonitorRow {
  id: string;
  userId: string;
  strategyId: string;
  versionId: string;
  name: string;
  enabled: boolean;
  frequency: string;
  hourUtc: number;
  weekday: number;
  dataSource: string;
  bars: number;
  alertOnRegimeChange: boolean;
  maxDrawdownPct: number;
  minNetProfitPct: number | null;
  minWinRatePct: number | null;
  lastRegime: string;
  version: { definition: unknown };
}

async function loadMonitor(
  monitorId: string,
  userId?: string,
): Promise<MonitorRow | null> {
  return prisma.strategyMonitor.findFirst({
    where: userId ? { id: monitorId, userId } : { id: monitorId },
    include: {
      version: { select: { definition: true } },
    },
  });
}

export async function executeMonitor(
  monitorId: string,
  options: { userId?: string; reschedule?: boolean; notify?: boolean } = {},
): Promise<MonitorRunSummary> {
  await ensureTradingFeatureSchema();
  const monitor = await loadMonitor(monitorId, options.userId);
  if (!monitor) {
    throw new Error("El monitor no existe.");
  }

  const reschedule = options.reschedule !== false;
  if (reschedule) {
    await prisma.strategyMonitor.update({
      where: { id: monitor.id },
      data: {
        nextRunAt: nextRunAt({
          frequency: monitor.frequency,
          hourUtc: monitor.hourUtc,
          weekday: monitor.weekday,
        }),
      },
    });
  }

  const startedAt = new Date();
  const validation = validateStrategy(monitor.version.definition);
  if (!validation.ok) {
    return saveError(
      monitor,
      startedAt,
      `La versión guardada ya no es válida: ${validation.errors.slice(0, 3).join(" · ")}`,
    );
  }

  const strategy = validation.strategy;
  const bars = Math.min(Math.max(Math.trunc(monitor.bars), 100), 20_000);
  const dataSource = monitor.dataSource === "synthetic" ? "synthetic" : "real";

  try {
    const loaded = await loadCandles(
      {
        symbol: strategy.symbol,
        market: strategy.market,
        timeframe: strategy.timeframe,
        bars,
      },
      dataSource,
    );

    const result = await heavyQueue.run(() =>
      runBacktest(strategy, loaded.candles, { maxTradesReturned: 1 }),
    );

    const regime = classifyRegime(loaded.candles);
    const previousRegime = monitor.lastRegime;
    const regimeChanged = Boolean(
      previousRegime && previousRegime !== regime.key && monitor.alertOnRegimeChange,
    );
    const metrics = result.metrics;
    const alerts: string[] = [];

    if (regimeChanged) {
      alerts.push(
        `Régimen ${previousRegime} → ${regime.key} (${regime.label}).`,
      );
    }
    if (
      monitor.maxDrawdownPct > 0 &&
      metrics.maxDrawdownPct >= monitor.maxDrawdownPct
    ) {
      alerts.push(
        `Drawdown ${metrics.maxDrawdownPct.toFixed(1)}% ≥ umbral ${monitor.maxDrawdownPct}%.`,
      );
    }
    if (
      monitor.minNetProfitPct !== null &&
      metrics.netProfitPct < monitor.minNetProfitPct
    ) {
      alerts.push(
        `Retorno ${metrics.netProfitPct.toFixed(1)}% < umbral ${monitor.minNetProfitPct}%.`,
      );
    }
    if (
      monitor.minWinRatePct !== null &&
      metrics.winRatePct < monitor.minWinRatePct
    ) {
      alerts.push(
        `Acierto ${metrics.winRatePct.toFixed(1)}% < umbral ${monitor.minWinRatePct}%.`,
      );
    }

    const status = alerts.length > 0 ? "alert" : "ok";
    const name = monitor.name || strategy.name;
    const summary =
      alerts.length > 0
        ? alerts.join(" ")
        : `Sin cambios relevantes. Retorno ${metrics.netProfitPct.toFixed(1)}%, drawdown ${metrics.maxDrawdownPct.toFixed(1)}%, ${metrics.totalTrades} operaciones.`;
    const title =
      status === "alert"
        ? regimeChanged
          ? `Cambio de régimen: ${name}`
          : `Monitor: ${name}`
        : `Monitor OK: ${name}`;

    const metricSummary = {
      netProfitPct: metrics.netProfitPct,
      maxDrawdownPct: metrics.maxDrawdownPct,
      winRatePct: metrics.winRatePct,
      totalTrades: metrics.totalTrades,
      profitFactor: metrics.profitFactor,
      sharpe: metrics.sharpe,
      finalEquity: result.finalEquity,
      totalCosts: metrics.totalCosts,
      trend: regime.trend,
      volatility: regime.volatility,
      slopePct: regime.slopePct,
      atrPct: regime.atrPct,
      volatilityRatio: regime.volatilityRatio,
    };

    const run = await prisma.strategyMonitorRun.create({
      data: {
        monitorId: monitor.id,
        status,
        regime: regime.key,
        previousRegime,
        regimeChanged,
        title,
        summary,
        metrics: metricSummary as Prisma.InputJsonValue,
        warnings: loaded.warnings as unknown as Prisma.InputJsonValue,
        dataSource: loaded.source,
        provider: loaded.provider,
        bars: loaded.candles.length,
        startedAt,
        finishedAt: new Date(),
      },
      select: { id: true },
    });

    await prisma.strategyMonitor.update({
      where: { id: monitor.id },
      data: {
        lastRunAt: startedAt,
        lastStatus: status,
        lastMessage: summary,
        lastRegime: regime.key,
        lastMetrics: metricSummary as Prisma.InputJsonValue,
      },
    });

    if (status === "alert" && options.notify !== false) {
      notifyMonitorAlert({
        userId: monitor.userId,
        monitorId: monitor.id,
        name,
        title,
        summary,
        regime: regime.label,
      });
    }

    return {
      runId: run.id,
      monitorId: monitor.id,
      status,
      regime: regime.key,
      previousRegime,
      regimeChanged,
      summary,
    };
  } catch (error) {
    return saveError(
      monitor,
      startedAt,
      error instanceof Error ? error.message : "Error desconocido.",
    );
  }
}

async function saveError(
  monitor: MonitorRow,
  startedAt: Date,
  summary: string,
): Promise<MonitorRunSummary> {
  const run = await prisma.strategyMonitorRun.create({
    data: {
      monitorId: monitor.id,
      status: "error",
      title: `Error en el monitor: ${monitor.name || "estrategia"}`,
      summary,
      startedAt,
      finishedAt: new Date(),
    },
    select: { id: true },
  });

  await prisma.strategyMonitor.update({
    where: { id: monitor.id },
    data: {
      lastRunAt: startedAt,
      lastStatus: "error",
      lastMessage: summary,
    },
  });

  return {
    runId: run.id,
    monitorId: monitor.id,
    status: "error",
    regime: monitor.lastRegime,
    previousRegime: monitor.lastRegime,
    regimeChanged: false,
    summary,
  };
}

/** Ejecuta los monitores vencidos. En Vercel lo llama el cron diario. */
export async function runDueMonitors(
  options: { userId?: string; limit?: number; now?: Date; budgetMs?: number } = {},
): Promise<MonitorRunSummary[]> {
  await ensureTradingFeatureSchema();
  const now = options.now ?? new Date();
  const configuredLimit = Number(process.env.ORYON_MONITOR_LIMIT ?? "20");
  const limit = Number.isFinite(configuredLimit) ? configuredLimit : 20;
  // Igual que en las alertas: mejor parar y continuar en la siguiente pasada
  // que morir a mitad del cron.
  const budgetMs = Math.min(Math.max(options.budgetMs ?? 45_000, 5_000), 300_000);
  const deadline = Date.now() + budgetMs;
  const monitors = await prisma.strategyMonitor.findMany({
    where: {
      enabled: true,
      ...(options.userId ? { userId: options.userId } : {}),
      OR: [{ nextRunAt: null }, { nextRunAt: { lte: now } }],
    },
    orderBy: [{ nextRunAt: "asc" }, { createdAt: "asc" }],
    take: Math.min(Math.max(options.limit ?? limit, 1), 100),
    select: { id: true },
  });

  const concurrency = Math.min(
    Math.max(Number(process.env.ORYON_MONITOR_CONCURRENCY ?? "2"), 1),
    5,
  );
  const results: MonitorRunSummary[] = [];
  for (let index = 0; index < monitors.length; index += concurrency) {
    if (Date.now() > deadline) {
      logWarn("Monitores sin presupuesto: el resto va en la siguiente pasada", {
        processed: results.length,
        remaining: monitors.length - results.length,
      });
      break;
    }
    const batch = monitors.slice(index, index + concurrency);
    const batchResults = await Promise.all(
      batch.map(async (monitor) => {
        try {
          return await executeMonitor(monitor.id, { reschedule: true });
        } catch (error) {
          return {
            runId: null,
            monitorId: monitor.id,
            status: "error",
            regime: "",
            previousRegime: "",
            regimeChanged: false,
            summary:
              error instanceof Error ? error.message : "Error desconocido.",
          } satisfies MonitorRunSummary;
        }
      }),
    );
    results.push(...batchResults);
  }
  return results;
}
