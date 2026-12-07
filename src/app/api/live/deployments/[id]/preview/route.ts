import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { runBacktest } from "@/lib/backtest/engine";
import { prisma } from "@/lib/db";
import { dataSymbolFor, marketForBrokerSymbol } from "@/lib/live/symbols";
import { loadCandles } from "@/lib/market/data";
import { clampCloseAtR } from "@/lib/live/sizing";
import { validateStrategy, timeframeSchema } from "@/lib/strategy/schema";

/**
 * Rentabilidad histórica de un despliegue con la configuración actual.
 *
 * Usa la definición guardada de la estrategia, pero aplica el símbolo,
 * temporalidad, dirección y cierre por porcentaje del despliegue. No consume
 * cuota de backtests ni guarda una ejecución.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const { id } = await params;
  const deployment = await prisma.deployment.findFirst({
    where: { id, userId: user.id },
    select: {
      symbol: true,
      timeframe: true,
      direction: true,
      closeAtR: true,
      entryMode: true,
      stopLossX: true,
      sizingMode: true,
      fixedAmount: true,
      fixedLots: true,
      version: { select: { definition: true } },
    },
  });
  if (!deployment) {
    return Response.json(
      { ok: false, error: "El despliegue no existe." },
      { status: 404 },
    );
  }

  const body = (await request.json().catch(() => null)) as
    | {
        symbol?: unknown;
        timeframe?: unknown;
        direction?: unknown;
        closeAtR?: unknown;
      }
    | null;
  const symbol =
    typeof body?.symbol === "string" && body.symbol.trim()
      ? body.symbol.trim().toUpperCase()
      : deployment.symbol;
  const parsedTimeframe = timeframeSchema.safeParse(body?.timeframe);
  const timeframe = parsedTimeframe.success
    ? parsedTimeframe.data
    : (deployment.timeframe as "1m" | "5m" | "15m" | "1h" | "4h" | "1d");
  const direction =
    body?.direction === "auto" ||
    body?.direction === "long" ||
    body?.direction === "short"
      ? body.direction
      : deployment.direction;
  const closeAtR =
    typeof body?.closeAtR === "number" && Number.isFinite(body.closeAtR)
      ? clampCloseAtR(body.closeAtR)
      : deployment.closeAtR;

  const validation = validateStrategy(deployment.version.definition);
  if (!validation.ok) {
    return Response.json(
      { ok: false, error: "La estrategia guardada no es válida." },
      { status: 422 },
    );
  }

  const strategy = {
    ...validation.strategy,
    symbol: dataSymbolFor(symbol),
    market: marketForBrokerSymbol(symbol),
    timeframe,
    direction:
      direction === "long" || direction === "short"
        ? direction
        : validation.strategy.direction,
    risk: {
      ...validation.strategy.risk,
      ...(closeAtR > 0 &&
      validation.strategy.risk.stopLossMode === "percent" &&
      validation.strategy.risk.stopLossPct
        ? {
            takeProfitMode: "percent" as const,
            takeProfitPct:
              closeAtR * validation.strategy.risk.stopLossPct,
          }
        : {}),
    },
  };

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

  if (deployment.entryMode === "everyCandle") {
    const price = loaded.candles[loaded.candles.length - 1]?.close ?? 0;
    const lots = deployment.fixedLots > 0 ? deployment.fixedLots : 0.01;
    const contract =
      strategy.market === "crypto" ? 1 : /^XAU/i.test(symbol) ? 100 : 100_000;
    const fixed = Number(deployment.fixedAmount);
    if (price > 0 && lots > 0 && contract > 0) {
      if (closeAtR > 1 && fixed > 0) {
        const tpMoney = fixed * (closeAtR - 1);
        strategy.risk.takeProfitMode = "percent";
        strategy.risk.takeProfitPct =
          (tpMoney / (lots * contract * price)) * 100;
      }
      if (deployment.stopLossX > 0 && fixed > 0) {
        const slMoney = fixed * deployment.stopLossX;
        strategy.risk.stopLossMode = "percent";
        strategy.risk.stopLossPct =
          (slMoney / (lots * contract * price)) * 100;
      }
    }
  }

  const result = runBacktest(strategy, loaded.candles, {
    maxTradesReturned: 0,
    trials: 1,
    entryMode:
      deployment.entryMode === "everyCandle" ? "everyCandle" : "signal",
  });

  return Response.json({
    ok: true,
    metrics: result.metrics,
    barsUsed: loaded.candles.length,
    provider: loaded.provider,
    timeframe,
    symbol,
  });
}
