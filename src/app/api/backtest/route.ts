import { getApiUser } from "@/lib/auth/api";
import {
  checkDesktopDailyQuota,
  checkQuota,
  dailyQuotaResponse,
  quotaResponse,
  recordUsage,
} from "@/lib/billing/quota";
import { runBacktest } from "@/lib/backtest/engine";
import type { ChartCandle } from "@/lib/backtest/types";
import { heavyQueue, queueErrorResponse } from "@/lib/jobs/heavy-queue";
import { loadCandles, type DataSource } from "@/lib/market/data";
import type { Candle } from "@/lib/market/types";
import { limitCalculation } from "@/lib/rate-limit";

export const maxDuration = 60;
import { validateStrategy } from "@/lib/strategy/schema";

const MAX_BARS = 20_000;
const MAX_CHART_CANDLES = 420;

function downsample<T>(items: T[], maxPoints: number): T[] {
  if (items.length <= maxPoints) return items;
  const step = items.length / maxPoints;
  const out: T[] = [];
  for (let i = 0; i < maxPoints; i += 1) {
    out.push(items[Math.floor(i * step)]);
  }
  out[out.length - 1] = items[items.length - 1];
  return out;
}

/**
 * Reduce la muestra a las velas que caben en pantalla agrupando por bloques:
 * apertura del primero, máximo, mínimo y cierre del último. Así el dibujo
 * conserva la forma aunque el backtest use miles de velas.
 */
function downsampleCandles(
  candles: Candle[],
  maxPoints: number,
): ChartCandle[] {
  const toChart = (candle: Candle): ChartCandle => ({
    time: candle.time,
    open: candle.open,
    high: candle.high,
    low: candle.low,
    close: candle.close,
  });

  if (candles.length <= maxPoints) return candles.map(toChart);

  const step = candles.length / maxPoints;
  const out: ChartCandle[] = [];

  for (let i = 0; i < maxPoints; i += 1) {
    const start = Math.floor(i * step);
    const end = Math.max(
      start + 1,
      Math.min(candles.length, Math.floor((i + 1) * step)),
    );

    let high = -Infinity;
    let low = Infinity;
    for (let j = start; j < end; j += 1) {
      high = Math.max(high, candles[j].high);
      low = Math.min(low, candles[j].low);
    }

    out.push({
      time: candles[start].time,
      open: candles[start].open,
      high,
      low,
      close: candles[end - 1].close,
    });
  }

  return out;
}

export async function POST(request: Request) {
  const limited = await limitCalculation(request, "backtest");
  if (limited) return limited;

  const user = await getApiUser();
  if (user) {
    const daily = await checkDesktopDailyQuota(user.id, "backtest");
    if (daily.limited) return dailyQuotaResponse(daily);
    const quota = await checkQuota(user.id, "backtestsPerMonth", 1);
    if (!quota.allowed) return quotaResponse(quota);
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "El cuerpo de la petición no es JSON válido." },
      { status: 400 },
    );
  }

  const payload = body as {
    strategy?: unknown;
    bars?: unknown;
    dataSource?: unknown;
    trials?: unknown;
  };

  const validation = validateStrategy(payload.strategy);

  if (!validation.ok) {
    return Response.json(
      { error: "Estrategia no válida.", issues: validation.errors },
      { status: 422 },
    );
  }

  const strategy = validation.strategy;
  const requestedBars = Number(payload.bars ?? 1_500);
  const bars = Number.isFinite(requestedBars)
    ? Math.min(Math.max(Math.trunc(requestedBars), 100), MAX_BARS)
    : 1_500;

  const dataSource: DataSource =
    payload.dataSource === "synthetic" ? "synthetic" : "real";

  const requestedTrials = Number(payload.trials ?? 1);
  const trials = Number.isFinite(requestedTrials)
    ? Math.min(Math.max(Math.trunc(requestedTrials), 1), 10_000)
    : 1;

  const loaded = await loadCandles(
    {
      symbol: strategy.symbol,
      market: strategy.market,
      timeframe: strategy.timeframe,
      bars,
    },
    dataSource,
  );

  let result;
  try {
    result = await heavyQueue.run(() =>
      runBacktest(strategy, loaded.candles, {
        maxTradesReturned: 500,
        trials,
      }),
    );
  } catch (error) {
    const queueError = queueErrorResponse(error);
    if (queueError) return queueError;
    throw error;
  }

  if (user) {
    await recordUsage(user.id, "backtest", 1, {
      symbol: strategy.symbol,
      timeframe: strategy.timeframe,
      bars: loaded.candles.length,
      dataSource: loaded.source,
    });
  }

  return Response.json({
    ...result,
    warnings: [...loaded.warnings, ...result.warnings],
    equityCurve: downsample(result.equityCurve, 500),
    benchmarkEquityCurve: downsample(result.benchmarkEquityCurve, 500),
    candles: downsampleCandles(loaded.candles, MAX_CHART_CANDLES),
    barsUsed: loaded.candles.length,
    dataSource: loaded.source,
    provider: loaded.provider,
    datasetId: loaded.datasetId,
  });
}
