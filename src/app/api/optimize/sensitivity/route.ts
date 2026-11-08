import {
  computeSensitivity,
  isSensitivityMetric,
  sensitivityAxes,
} from "@/lib/backtest/sensitivity";
import { validateOptimizeAxes } from "@/lib/backtest/optimize";
import { heavyQueue, queueErrorResponse } from "@/lib/jobs/heavy-queue";
import { loadCandles, type DataSource } from "@/lib/market/data";
import { limitCalculation } from "@/lib/rate-limit";

export const maxDuration = 60;
import { validateStrategy } from "@/lib/strategy/schema";

const MAX_BARS = 20_000;

export async function POST(request: Request) {
  const limited = await limitCalculation(request, "optimize");
  if (limited) return limited;

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { ok: false, error: "El cuerpo de la petición no es JSON válido." },
      { status: 400 },
    );
  }

  const payload = body as {
    strategy?: unknown;
    bars?: unknown;
    dataSource?: unknown;
    axes?: unknown;
    metric?: unknown;
  };

  const validation = validateStrategy(payload.strategy);

  if (!validation.ok) {
    return Response.json(
      {
        ok: false,
        error: "Estrategia no válida.",
        issues: validation.errors,
      },
      { status: 422 },
    );
  }

  const strategy = validation.strategy;

  if (!Array.isArray(payload.axes) || payload.axes.length !== 2) {
    return Response.json(
      {
        ok: false,
        error: "El mapa necesita exactamente dos parámetros.",
      },
      { status: 422 },
    );
  }

  const axesValidation = validateOptimizeAxes(strategy, payload.axes);

  if (!axesValidation.ok) {
    return Response.json(
      { ok: false, error: "Parámetros no válidos.", issues: axesValidation.errors },
      { status: 422 },
    );
  }

  const axes = sensitivityAxes(axesValidation.axes);

  if (!axes) {
    return Response.json(
      {
        ok: false,
        error: "Cada eje admite como máximo 12 valores en el mapa.",
      },
      { status: 422 },
    );
  }

  const metric = isSensitivityMetric(payload.metric)
    ? payload.metric
    : "netProfit";

  const requestedBars = Number(payload.bars ?? 1_500);
  const bars = Number.isFinite(requestedBars)
    ? Math.min(Math.max(Math.trunc(requestedBars), 300), MAX_BARS)
    : 1_500;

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

  if (loaded.candles.length < 30) {
    return Response.json(
      {
        ok: false,
        error: "Hacen falta al menos 30 velas para el mapa de sensibilidad.",
      },
      { status: 422 },
    );
  }

  let result;
  try {
    result = await heavyQueue.run(() =>
      computeSensitivity(strategy, loaded.candles, axes, metric),
    );
  } catch (error) {
    const queueError = queueErrorResponse(error);
    if (queueError) return queueError;
    throw error;
  }

  return Response.json({
    ok: true,
    ...result,
    barsUsed: loaded.candles.length,
    dataSource: loaded.source,
    provider: loaded.provider,
    symbol: strategy.symbol,
    timeframe: strategy.timeframe,
    warnings: loaded.warnings,
  });
}
