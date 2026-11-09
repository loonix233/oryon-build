import {
  runPortfolioBacktest,
  type PortfolioLegInput,
  type PortfolioOptions,
} from "@/lib/backtest/portfolio";
import type { EquityPoint } from "@/lib/backtest/types";
import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { checkQuota, quotaResponse, recordUsage } from "@/lib/billing/quota";
import { prisma } from "@/lib/db";
import { heavyQueue, queueErrorResponse } from "@/lib/jobs/heavy-queue";
import { loadCandles, type DataSource } from "@/lib/market/data";
import { limitUserAction } from "@/lib/rate-limit";
import { validateStrategy } from "@/lib/strategy/schema";

export const maxDuration = 60;

const MAX_BARS = 20_000;
const MAX_LEGS = 12;

function numberIn(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function downsamplePoints(points: EquityPoint[], maxPoints: number): EquityPoint[] {
  if (points.length <= maxPoints) return points;
  const step = points.length / maxPoints;
  const out: EquityPoint[] = [];
  for (let index = 0; index < maxPoints; index += 1) {
    out.push(points[Math.floor(index * step)]);
  }
  out[out.length - 1] = points[points.length - 1];
  return out;
}

/**
 * Backtest de cartera: varias versiones guardadas comparten capital, límites
 * y matriz de correlación. No es la suma de backtests aislados.
 */
export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const limited = await limitUserAction(
    user.id,
    "portfolio-backtest",
    10,
    60_000,
    "Has lanzado muchas carteras seguidas. Espera un minuto.",
  );
  if (limited) return limited;

  const quota = await checkQuota(user.id, "portfolioPerMonth", 1);
  if (!quota.allowed) return quotaResponse(quota);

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
    versionIds?: unknown;
    bars?: unknown;
    dataSource?: unknown;
    initialEquity?: unknown;
    maxConcurrentPositions?: unknown;
    maxGrossExposurePct?: unknown;
    maxDailyLossPct?: unknown;
    maxPortfolioRiskPct?: unknown;
    correlationThreshold?: unknown;
    correlationPenalty?: unknown;
  };

  const versionIds = Array.isArray(payload.versionIds)
    ? [
        ...new Set(
          payload.versionIds.filter(
            (item): item is string => typeof item === "string" && item.length > 0,
          ),
        ),
      ].slice(0, MAX_LEGS)
    : [];

  if (versionIds.length < 2) {
    return Response.json(
      {
        ok: false,
        error: "Elige al menos dos estrategias para construir una cartera.",
      },
      { status: 400 },
    );
  }

  const bars = numberIn(payload.bars, 1_500, 100, MAX_BARS);
  const dataSource: DataSource =
    payload.dataSource === "synthetic" ? "synthetic" : "real";

  const options: PortfolioOptions = {
    initialEquity: numberIn(payload.initialEquity, 10_000, 1_000, 1_000_000_000),
    maxConcurrentPositions: Math.trunc(
      numberIn(payload.maxConcurrentPositions, 6, 1, 20),
    ),
    maxGrossExposurePct: numberIn(payload.maxGrossExposurePct, 100, 10, 500),
    maxDailyLossPct: numberIn(payload.maxDailyLossPct, 5, 0, 50),
    maxPortfolioRiskPct: numberIn(payload.maxPortfolioRiskPct, 10, 0.1, 50),
    correlationThreshold: numberIn(payload.correlationThreshold, 0.7, 0, 0.99),
    correlationPenalty: numberIn(payload.correlationPenalty, 0.5, 0, 1),
    maxTradesReturned: 500,
  };

  const rows = await prisma.strategyVersion.findMany({
    where: {
      id: { in: versionIds },
      strategy: { userId: user.id },
    },
    select: {
      id: true,
      version: true,
      definition: true,
      strategy: { select: { id: true, name: true } },
    },
  });
  const byId = new Map(rows.map((row) => [row.id, row]));
  const missing = versionIds.filter((id) => !byId.has(id));
  if (missing.length > 0) {
    return Response.json(
      {
        ok: false,
        error: "Alguna de las versiones ya no existe o no es tuya.",
        missing,
      },
      { status: 404 },
    );
  }

  const issues: string[] = [];
  const configured = versionIds.flatMap((id) => {
    const row = byId.get(id)!;
    const validation = validateStrategy(row.definition);
    if (!validation.ok) {
      issues.push(
        `${row.strategy.name} v${row.version}: ${validation.errors.join(" · ")}`,
      );
      return [];
    }
    return [
      {
        versionId: row.id,
        strategyId: row.strategy.id,
        strategyName: row.strategy.name,
        version: row.version,
        strategy: validation.strategy,
      },
    ];
  });

  if (issues.length > 0) {
    return Response.json(
      {
        ok: false,
        error: "Hay versiones con una definición no válida.",
        issues,
      },
      { status: 422 },
    );
  }

  const loaded = await Promise.all(
    configured.map(async (leg) => {
      try {
        const result = await loadCandles(
          {
            symbol: leg.strategy.symbol,
            market: leg.strategy.market,
            timeframe: leg.strategy.timeframe,
            bars,
          },
          dataSource,
        );
        if (result.candles.length < 2) {
          return {
            ok: false as const,
            leg,
            error: "No hay velas suficientes para este símbolo.",
          };
        }
        return { ok: true as const, leg, result };
      } catch (error) {
        return {
          ok: false as const,
          leg,
          error:
            error instanceof Error
              ? error.message
              : "No se pudieron cargar las velas.",
        };
      }
    }),
  );

  const warnings: string[] = [];
  const missingLegs: Array<{ versionId: string; symbol: string; error: string }> = [];
  const portfolioLegs: PortfolioLegInput[] = [];
  const dataSources: Array<{
    versionId: string;
    symbol: string;
    source: string;
    provider: string;
    datasetId: string | null;
    bars: number;
  }> = [];

  for (const entry of loaded) {
    if (!entry.ok) {
      missingLegs.push({
        versionId: entry.leg.versionId,
        symbol: entry.leg.strategy.symbol,
        error: entry.error,
      });
      continue;
    }

    portfolioLegs.push({ ...entry.leg, candles: entry.result.candles });
    warnings.push(...entry.result.warnings);
    dataSources.push({
      versionId: entry.leg.versionId,
      symbol: entry.leg.strategy.symbol,
      source: entry.result.source,
      provider: entry.result.provider,
      datasetId: entry.result.datasetId,
      bars: entry.result.candles.length,
    });
  }

  if (portfolioLegs.length < 2) {
    return Response.json(
      {
        ok: false,
        error:
          "No hay suficientes estrategias con datos para ejecutar la cartera.",
        missingLegs,
      },
      { status: 502 },
    );
  }

  if (
    dataSource === "real" &&
    dataSources.some((source) => source.source !== "real")
  ) {
    warnings.push(
      "Parte de la cartera se ha calculado con datos sintéticos porque el proveedor no respondió. No saques conclusiones de esa parte.",
    );
  }

  let result;
  try {
    result = await heavyQueue.run(() =>
      runPortfolioBacktest(portfolioLegs, options),
    );
  } catch (error) {
    const queueError = queueErrorResponse(error);
    if (queueError) return queueError;
    throw error;
  }

  await recordUsage(user.id, "portfolio", 1, {
    legs: portfolioLegs.length,
    bars,
    dataSource,
  });

  return Response.json({
    ok: true,
    ...result,
    equityCurve: downsamplePoints(result.equityCurve, 800),
    benchmarkEquityCurve: downsamplePoints(result.benchmarkEquityCurve, 800),
    warnings: [...warnings, ...result.warnings],
    dataSources,
    missingLegs,
    barsRequested: bars,
  });
}
