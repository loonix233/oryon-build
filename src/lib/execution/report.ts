import { runBacktest } from "@/lib/backtest/engine";
import type { EquityPoint } from "@/lib/backtest/types";
import { prisma } from "@/lib/db";
import {
  summarizeExecutions,
  type ExecutionQualitySummary,
} from "@/lib/execution/quality";
import { ensureExecutionSchema } from "@/lib/execution/schema";
import { dataSymbolFor, marketForBrokerSymbol } from "@/lib/live/symbols";
import { loadCandles } from "@/lib/market/data";
import { TIMEFRAME_MINUTES, type Timeframe } from "@/lib/market/types";
import { toNumber } from "@/lib/money";
import type { Strategy } from "@/lib/strategy/schema";

/**
 * Informe de ejecución real.
 *
 * Une las órdenes guardadas en `ExecutionSample` con la curva de equity real
 * (`LiveSnapshot`) y una simulación del mismo periodo. La comparación se
 * normaliza al inicio del tramo real para que las dos curvas empiecen en 100.
 */

export interface ExecutionSampleRow {
  id: string;
  symbol: string;
  action: string;
  side: string;
  requestedPrice: number;
  filledPrice: number;
  volume: number;
  spreadPct: number;
  slippagePct: number;
  latencyMs: number;
  retcode: number;
  ok: boolean;
  reason: string;
  session: string;
  mode: string;
  requestedAt: Date;
}

export interface DeploymentQualityRow {
  id: string;
  strategyName: string;
  version: number;
  symbol: string;
  timeframe: string;
  status: string;
  attempts: number;
  fills: number;
  rejects: number;
  fillRatePct: number;
  avgSlippagePct: number | null;
  avgLatencyMs: number | null;
  avgSpreadPct: number | null;
  lastAt: Date | null;
}

export interface ExecutionComparison {
  real: EquityPoint[];
  simulated: EquityPoint[];
  initialEquity: number;
  startTime: number;
  endTime: number;
  realReturnPct: number;
  simulatedReturnPct: number;
  finalGapPct: number;
  maxGapPct: number;
  avgGapPct: number;
  warning: string | null;
  source: string;
  provider: string;
}

export interface SelectedExecutionDetail {
  id: string;
  strategyName: string;
  version: number;
  symbol: string;
  timeframe: string;
  mode: string;
  status: string;
  startedAt: Date | null;
  summary: ExecutionQualitySummary;
  comparison: ExecutionComparison | null;
  comparisonNote: string | null;
  samples: ExecutionSampleRow[];
}

export interface ExecutionReport {
  globalSummary: ExecutionQualitySummary;
  deployments: DeploymentQualityRow[];
  selected: SelectedExecutionDetail | null;
  recentSamples: ExecutionSampleRow[];
  warnings: string[];
}

function isTimeframe(value: string): value is Timeframe {
  return value in TIMEFRAME_MINUTES;
}

function valueAt(
  points: Array<{ time: number; equity: number }>,
  time: number,
): number | null {
  if (points.length === 0) return null;
  let last = points[0].equity;
  for (const point of points) {
    if (point.time <= time) last = point.equity;
    else break;
  }
  return last;
}

function downsampleTimes(times: number[], maxPoints: number): number[] {
  if (times.length <= maxPoints) return times;
  const step = (times.length - 1) / (maxPoints - 1);
  const out: number[] = [];
  for (let index = 0; index < maxPoints; index += 1) {
    out.push(times[Math.round(index * step)]);
  }
  return [...new Set(out)];
}

function withDrawdown(points: Array<{ time: number; equity: number }>): EquityPoint[] {
  let peak = 0;
  return points.map((point) => {
    peak = Math.max(peak, point.equity);
    return {
      time: point.time,
      equity: point.equity,
      drawdownPct: peak > 0 ? ((peak - point.equity) / peak) * 100 : 0,
    };
  });
}

export function buildComparison(input: {
  real: Array<{ time: number; equity: number }>;
  simulated: Array<{ time: number; equity: number }>;
  source: string;
  provider: string;
}): ExecutionComparison | null {
  const real = input.real.filter(
    (point) => Number.isFinite(point.equity) && point.equity > 0,
  );
  const simulated = input.simulated.filter(
    (point) => Number.isFinite(point.equity) && point.equity > 0,
  );
  if (real.length < 2 || simulated.length < 2) return null;

  const start = Math.max(real[0].time, simulated[0].time);
  const end = Math.min(
    real[real.length - 1].time,
    simulated[simulated.length - 1].time,
  );
  if (!(end > start)) return null;

  const realStart = valueAt(real, start);
  const simStart = valueAt(simulated, start);
  if (!realStart || !simStart) return null;

  const times = new Set<number>([start, end]);
  for (const point of real) {
    if (point.time >= start && point.time <= end) times.add(point.time);
  }
  for (const point of simulated) {
    if (point.time >= start && point.time <= end) times.add(point.time);
  }
  const timeline = downsampleTimes(
    [...times].sort((left, right) => left - right),
    300,
  );

  const realCurve = withDrawdown(
    timeline.map((time) => ({
      time,
      equity: ((valueAt(real, time) ?? realStart) / realStart) * 100,
    })),
  );
  const simulatedCurve = withDrawdown(
    timeline.map((time) => ({
      time,
      equity: ((valueAt(simulated, time) ?? simStart) / simStart) * 100,
    })),
  );

  const gaps = realCurve.map((point, index) =>
    point.equity - simulatedCurve[index].equity,
  );
  const finalGapPct = gaps[gaps.length - 1] ?? 0;
  const maxGapPct = gaps.reduce(
    (worst, gap) => Math.max(worst, Math.abs(gap)),
    0,
  );
  const avgGapPct =
    gaps.reduce((sum, gap) => sum + Math.abs(gap), 0) / Math.max(1, gaps.length);

  const warning =
    maxGapPct >= 10
      ? `La curva real se ha separado de la simulada hasta ${maxGapPct.toFixed(1)} puntos. Revisa slippage, spreads y sesiones antes de dar por buena la simulación.`
      : null;

  return {
    real: realCurve,
    simulated: simulatedCurve,
    initialEquity: 100,
    startTime: start,
    endTime: end,
    realReturnPct: (realCurve[realCurve.length - 1]?.equity ?? 100) - 100,
    simulatedReturnPct:
      (simulatedCurve[simulatedCurve.length - 1]?.equity ?? 100) - 100,
    finalGapPct,
    maxGapPct,
    avgGapPct,
    warning,
    source: input.source,
    provider: input.provider,
  };
}

function toSampleRow(row: {
  id: string;
  symbol: string;
  action: string;
  side: string;
  requestedPrice: number | { toNumber(): number };
  filledPrice: number | { toNumber(): number };
  volume: number | { toNumber(): number };
  spreadPct: number | { toNumber(): number };
  slippagePct: number | { toNumber(): number };
  latencyMs: number;
  retcode: number;
  ok: boolean;
  reason: string;
  session: string;
  mode: string;
  requestedAt: Date;
}): ExecutionSampleRow {
  return {
    id: row.id,
    symbol: row.symbol,
    action: row.action,
    side: row.side,
    requestedPrice: toNumber(row.requestedPrice),
    filledPrice: toNumber(row.filledPrice),
    volume: toNumber(row.volume),
    spreadPct: toNumber(row.spreadPct),
    slippagePct: toNumber(row.slippagePct),
    latencyMs: row.latencyMs,
    retcode: row.retcode,
    ok: row.ok,
    reason: row.reason,
    session: row.session,
    mode: row.mode,
    requestedAt: row.requestedAt,
  };
}

export async function getExecutionReport(
  userId: string,
  deploymentId?: string,
): Promise<ExecutionReport> {
  await ensureExecutionSchema();

  const [allSamples, deployments] = await Promise.all([
    prisma.executionSample.findMany({
      where: { userId, mode: "live" },
      // Se toman las más recientes; el resumen no depende del orden.
      orderBy: { requestedAt: "desc" },
      take: 5_000,
    }),
    prisma.deployment.findMany({
      where: { userId, mode: "live" },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        symbol: true,
        timeframe: true,
        status: true,
        startedAt: true,
        createdAt: true,
        versionId: true,
        version: {
          select: {
            version: true,
            definition: true,
            strategy: { select: { id: true, name: true } },
          },
        },
      },
    }),
  ]);

  const globalSummary = summarizeExecutions(allSamples);
  const warnings: string[] = [];
  if (allSamples.length === 0) {
    warnings.push(
      "Todavía no hay órdenes reales registradas. En cuanto un despliegue live envíe una orden, aparecerá aquí con su slippage y latencia.",
    );
  }

  const rowsByDeployment = new Map<string, typeof allSamples>();
  for (const sample of allSamples) {
    if (!sample.deploymentId) continue;
    const list = rowsByDeployment.get(sample.deploymentId) ?? [];
    list.push(sample);
    rowsByDeployment.set(sample.deploymentId, list);
  }

  const deploymentRows: DeploymentQualityRow[] = deployments.map((deployment) => {
    const samples = rowsByDeployment.get(deployment.id) ?? [];
    const summary = summarizeExecutions(samples);
    const lastAt = samples[0]?.requestedAt ?? null;
    return {
      id: deployment.id,
      strategyName: deployment.version.strategy.name,
      version: deployment.version.version,
      symbol: deployment.symbol,
      timeframe: deployment.timeframe,
      status: deployment.status,
      attempts: summary.attempts,
      fills: summary.fills,
      rejects: summary.rejects,
      fillRatePct: summary.fillRatePct,
      avgSlippagePct: summary.avgSlippagePct,
      avgLatencyMs: summary.avgLatencyMs,
      avgSpreadPct: summary.avgSpreadPct,
      lastAt,
    };
  });

  const selectedDeployment =
    deploymentId !== undefined
      ? deployments.find((deployment) => deployment.id === deploymentId) ?? null
      : null;

  let selected: SelectedExecutionDetail | null = null;
  if (selectedDeployment) {
    const selectedSamplesRows = await prisma.executionSample.findMany({
      where: { userId, mode: "live", deploymentId: selectedDeployment.id },
      orderBy: { requestedAt: "desc" },
      take: 2_000,
    });
    const selectedSamples = selectedSamplesRows.map(toSampleRow);
    const summary = summarizeExecutions(selectedSamplesRows);

    let comparison: ExecutionComparison | null = null;
    let comparisonNote: string | null = null;

    const snapshots = await prisma.liveSnapshot.findMany({
      where: { deploymentId: selectedDeployment.id },
      orderBy: { createdAt: "desc" },
      take: 5_000,
      select: { equity: true, createdAt: true },
    });
    const real = [...snapshots]
      .reverse()
      .map((snapshot) => ({
        time: snapshot.createdAt.getTime(),
        equity: toNumber(snapshot.equity),
      }));

    if (real.length < 2) {
      comparisonNote =
        "Todavía no hay suficientes snapshots de equity real para comparar la curva.";
    } else {
      const definition = selectedDeployment.version.definition as unknown as Strategy;
      const timeframe = isTimeframe(selectedDeployment.timeframe)
        ? selectedDeployment.timeframe
        : definition.timeframe;
      const strategy: Strategy = {
        ...definition,
        symbol: dataSymbolFor(selectedDeployment.symbol),
        market: marketForBrokerSymbol(selectedDeployment.symbol),
        timeframe,
      };

      const start = real[0].time;
      const end = real[real.length - 1].time;
      const durationBars = Math.ceil(
        (end - start) / (TIMEFRAME_MINUTES[timeframe] * 60_000),
      );
      const bars = Math.min(20_000, Math.max(400, durationBars + 500));

      try {
        const loaded = await loadCandles(
          {
            symbol: strategy.symbol,
            market: strategy.market,
            timeframe: strategy.timeframe,
            bars,
          },
          "real",
        );

        const firstIndex = loaded.candles.findIndex(
          (candle) => candle.time >= start,
        );
        const warmup = 300;
        const startIndex =
          firstIndex >= 0 ? Math.max(0, firstIndex - warmup) : 0;
        const simCandles = loaded.candles.slice(startIndex);
        const simulated = runBacktest(strategy, simCandles, {
          initialEquity: real[0].equity,
          maxTradesReturned: 1,
        });

        comparison = buildComparison({
          real,
          simulated: simulated.equityCurve.map((point) => ({
            time: point.time,
            equity: point.equity,
          })),
          source: loaded.source === "real" ? loaded.provider : "sintéticos",
          provider: loaded.provider,
        });

        if (loaded.warnings.length > 0) {
          comparisonNote = loaded.warnings.slice(0, 2).join(" ");
        }
        if (!comparison) {
          comparisonNote =
            comparisonNote ??
            "La simulación y las snapshots reales no se solapan en el tiempo.";
        }
      } catch (error) {
        comparisonNote =
          error instanceof Error
            ? `No se pudo simular el periodo real: ${error.message}`
            : "No se pudo simular el periodo real.";
      }
    }

    if (comparison?.warning) warnings.push(comparison.warning);

    selected = {
      id: selectedDeployment.id,
      strategyName: selectedDeployment.version.strategy.name,
      version: selectedDeployment.version.version,
      symbol: selectedDeployment.symbol,
      timeframe: selectedDeployment.timeframe,
      mode: "live",
      status: selectedDeployment.status,
      startedAt: selectedDeployment.startedAt,
      summary,
      comparison,
      comparisonNote,
      samples: selectedSamples.slice(0, 80),
    };
  }

  const recentSamples = (
    selected
      ? selected.samples
      : allSamples.slice(0, 80).map(toSampleRow)
  ).slice(0, 80);

  return {
    globalSummary,
    deployments: deploymentRows,
    selected,
    recentSamples,
    warnings: [...new Set(warnings)],
  };
}
