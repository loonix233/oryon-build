import {
  MAX_WALK_FORWARD_FOLDS,
  MIN_FOLD_BARS,
  MIN_WALK_FORWARD_FOLDS,
  walkForward,
} from "@/lib/backtest/robustness";
import { heavyQueue, queueErrorResponse } from "@/lib/jobs/heavy-queue";
import { loadCandles, type DataSource } from "@/lib/market/data";
import { limitCalculation } from "@/lib/rate-limit";

export const maxDuration = 60;
import { validateStrategy } from "@/lib/strategy/schema";

const MAX_BARS = 20_000;

export async function POST(request: Request) {
  const limited = await limitCalculation(request, "backtest");
  if (limited) return limited;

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
    folds?: unknown;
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
    ? Math.min(Math.max(Math.trunc(requestedBars), 300), MAX_BARS)
    : 1_500;

  const requestedFolds = Number(payload.folds ?? 4);
  const folds = Number.isFinite(requestedFolds)
    ? Math.min(
        Math.max(Math.trunc(requestedFolds), MIN_WALK_FORWARD_FOLDS),
        MAX_WALK_FORWARD_FOLDS,
      )
    : 4;

  const dataSource: DataSource =
    payload.dataSource === "synthetic" ? "synthetic" : "real";

  const loaded = await loadCandles(
    {
      symbol: strategy.symbol,
      market: strategy.market,
      timeframe: strategy.timeframe,
      bars,
    },
    dataSource,
  );

  const usableFolds = Math.floor(loaded.candles.length / MIN_FOLD_BARS);

  if (usableFolds < MIN_WALK_FORWARD_FOLDS) {
    return Response.json(
      {
        error: `Hacen falta al menos ${MIN_FOLD_BARS * MIN_WALK_FORWARD_FOLDS} velas para dividir en dos tramos.`,
      },
      { status: 422 },
    );
  }

  let result;
  try {
    result = await heavyQueue.run(() =>
      walkForward(strategy, loaded.candles, Math.min(folds, usableFolds)),
    );
  } catch (error) {
    const queueError = queueErrorResponse(error);
    if (queueError) return queueError;
    throw error;
  }

  return Response.json({
    ...result,
    requestedFolds: folds,
    usedFolds: result.folds.length,
    barsUsed: loaded.candles.length,
    dataSource: loaded.source,
    provider: loaded.provider,
    symbol: strategy.symbol,
    timeframe: strategy.timeframe,
    warnings: loaded.warnings,
  });
}
