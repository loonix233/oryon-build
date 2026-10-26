import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { runBacktest } from "@/lib/backtest/engine";
import { loadCandles, type DataSource } from "@/lib/market/data";
import { validateStrategy } from "@/lib/strategy/schema";

const MAX_BARS = 20_000;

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

export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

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

  const loaded = await loadCandles(
    {
      symbol: strategy.symbol,
      market: strategy.market,
      timeframe: strategy.timeframe,
      bars,
    },
    dataSource,
  );

  const result = runBacktest(strategy, loaded.candles, {
    maxTradesReturned: 500,
  });

  return Response.json({
    ...result,
    warnings: [...loaded.warnings, ...result.warnings],
    equityCurve: downsample(result.equityCurve, 500),
    barsUsed: loaded.candles.length,
    dataSource: loaded.source,
    provider: loaded.provider,
  });
}
