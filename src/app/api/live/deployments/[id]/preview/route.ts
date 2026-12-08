import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { runBacktest } from "@/lib/backtest/engine";
import { prisma } from "@/lib/db";
import { loadCandles } from "@/lib/market/data";
import { validateStrategy } from "@/lib/strategy/schema";

/**
 * Rentabilidad histórica de un despliegue: exactamente el mismo backtest que
 * el Laboratorio para la versión guardada, con 5.000 velas reales.
 *
 * No aplica símbolo, temporalidad, dirección ni cierre por R del despliegue:
 * así el porcentaje de Despliegues coincide siempre con el del Laboratorio.
 * No consume cuota de backtests ni guarda una ejecución.
 */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const { id } = await params;
  const deployment = await prisma.deployment.findFirst({
    where: { id, userId: user.id },
    select: { version: { select: { definition: true } } },
  });
  if (!deployment) {
    return Response.json(
      { ok: false, error: "El despliegue no existe." },
      { status: 404 },
    );
  }

  const validation = validateStrategy(deployment.version.definition);
  if (!validation.ok) {
    return Response.json(
      { ok: false, error: "La estrategia guardada no es válida." },
      { status: 422 },
    );
  }
  const strategy = validation.strategy;

  const loaded = await loadCandles(
    {
      symbol: strategy.symbol,
      market: strategy.market,
      timeframe: strategy.timeframe,
      bars: 5_000,
    },
    "real",
  );
  if (loaded.source !== "real") {
    return Response.json(
      {
        ok: false,
        error: "No hay datos reales suficientes para este activo y temporalidad.",
      },
      { status: 422 },
    );
  }

  const result = runBacktest(strategy, loaded.candles, {
    maxTradesReturned: 0,
    trials: 1,
  });

  return Response.json({
    ok: true,
    metrics: result.metrics,
    barsUsed: loaded.candles.length,
    provider: loaded.provider,
    timeframe: strategy.timeframe,
    symbol: strategy.symbol,
  });
}
