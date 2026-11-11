import { getDashboardSnapshot } from "@/lib/dashboard/positions";
import type {
  DashboardPosition,
  DashboardSnapshot,
  PnLSummary,
} from "@/lib/dashboard/types";
import { prisma } from "@/lib/db";
import { MIRROR_MAGIC, TELEGRAM_MAGIC } from "@/lib/live/magics";
import { dataSymbolFor, marketForBrokerSymbol } from "@/lib/live/symbols";
import type { Candle, Market, Timeframe } from "@/lib/market/types";
import { loadCandles } from "@/lib/market/data";
import {
  listLiveDeployments,
  type LiveDeploymentSummary,
} from "@/lib/persistence/live";
import { logWarn } from "@/lib/observability/logger";

export type PositionSource = "strategy" | "telegram" | "mirror" | "manual";

export interface RiskPosition extends DashboardPosition {
  source: PositionSource;
  managed: boolean;
  strategyName?: string;
}

export interface CorrelationPair {
  a: string;
  b: string;
  value: number;
}

export interface CorrelationResult {
  symbols: string[];
  matrix: Array<Array<number | null>>;
  top: CorrelationPair[];
  average: number | null;
  max: number | null;
  warning: string | null;
}

export interface RiskOverview {
  deployments: LiveDeploymentSummary[];
  runningDeployments: number;
  configuredRiskPct: number;
  tightestDailyLossPct: number | null;
  snapshot: DashboardSnapshot | null;
  summary: PnLSummary | null;
  bridgeError: string | null;
  positions: RiskPosition[];
  remoteBot: { enabled: boolean; strategyName: string } | null;
  mirror: { enabled: boolean; openOrders: number } | null;
  telegram: { autoExecuteEnabled: boolean; status: string } | null;
  correlation: CorrelationResult | null;
  correlationNote: string | null;
}

/** Correlación de Pearson; null si no hay muestra o varianza suficiente. */
export function pearson(x: number[], y: number[]): number | null {
  const size = Math.min(x.length, y.length);
  if (size < 4) return null;

  const xs = x.slice(0, size);
  const ys = y.slice(0, size);
  const meanX = xs.reduce((sum, value) => sum + value, 0) / size;
  const meanY = ys.reduce((sum, value) => sum + value, 0) / size;

  let covariance = 0;
  let varianceX = 0;
  let varianceY = 0;

  for (let index = 0; index < size; index += 1) {
    const dx = xs[index] - meanX;
    const dy = ys[index] - meanY;
    covariance += dx * dy;
    varianceX += dx * dx;
    varianceY += dy * dy;
  }

  if (varianceX <= 0 || varianceY <= 0) return null;
  return covariance / Math.sqrt(varianceX * varianceY);
}

function returnsByTime(candles: Candle[]): Map<number, number> {
  const returns = new Map<number, number>();
  for (let index = 1; index < candles.length; index += 1) {
    const previous = candles[index - 1].close;
    const current = candles[index].close;
    if (previous > 0 && current > 0) {
      returns.set(candles[index].time, current / previous - 1);
    }
  }
  return returns;
}

function correlationFromSeries(
  series: Map<string, Map<number, number>>,
): CorrelationResult | null {
  const symbols = [...series.keys()];
  if (symbols.length < 2) return null;

  const matrix: Array<Array<number | null>> = symbols.map(() =>
    symbols.map(() => null),
  );
  const pairs: CorrelationPair[] = [];

  for (let row = 0; row < symbols.length; row += 1) {
    matrix[row][row] = 1;
    for (let column = row + 1; column < symbols.length; column += 1) {
      const a = series.get(symbols[row])!;
      const b = series.get(symbols[column])!;
      const times = [...a.keys()]
        .filter((time) => b.has(time))
        .sort((left, right) => left - right)
        .slice(-120);

      const value = pearson(
        times.map((time) => a.get(time)!),
        times.map((time) => b.get(time)!),
      );

      matrix[row][column] = value;
      matrix[column][row] = value;
      if (value !== null) {
        pairs.push({ a: symbols[row], b: symbols[column], value });
      }
    }
  }

  if (pairs.length === 0) return null;

  const top = [...pairs]
    .sort((left, right) => Math.abs(right.value) - Math.abs(left.value))
    .slice(0, 6);
  const average =
    pairs.reduce((sum, pair) => sum + Math.abs(pair.value), 0) / pairs.length;
  const max = pairs.reduce(
    (worst, pair) => Math.max(worst, Math.abs(pair.value)),
    0,
  );

  return {
    symbols,
    matrix,
    top,
    average,
    max,
    warning:
      max >= 0.8
        ? "Hay al menos un par con correlación muy alta: si ambos despliegues abren a la vez, el riesgo se duplica."
        : average >= 0.6
          ? "La cartera está bastante correlacionada; el riesgo efectivo es mayor que la suma de porcentajes."
          : null,
  };
}

async function buildCorrelation(
  targets: Array<{ symbol: string; market: Market }>,
): Promise<{ result: CorrelationResult | null; note: string | null }> {
  const unique = new Map<string, { symbol: string; market: Market }>();
  for (const target of targets) {
    if (!target.symbol) continue;
    unique.set(target.symbol, target);
    if (unique.size >= 8) break;
  }

  const list = [...unique.values()];
  if (list.length < 2) {
    return {
      result: null,
      note: "Hacen falta al menos dos símbolos con exposición para calcular la correlación.",
    };
  }

  const loaded = await Promise.allSettled(
    list.map((target) =>
      loadCandles(
        {
          symbol: target.symbol,
          market: target.market,
          timeframe: "1d" as Timeframe,
          bars: 120,
        },
        "real",
      ),
    ),
  );

  const series = new Map<string, Map<number, number>>();
  let synthetic = false;

  loaded.forEach((entry, index) => {
    if (entry.status !== "fulfilled") return;
    if (entry.value.source !== "real") synthetic = true;
    const returns = returnsByTime(entry.value.candles);
    if (returns.size >= 10) series.set(list[index].symbol, returns);
  });

  if (series.size < 2) {
    return {
      result: null,
      note: "No hay suficientes datos diarios reales para calcular la correlación.",
    };
  }

  return {
    result: correlationFromSeries(series),
    note: synthetic
      ? "Parte de la correlación se ha calculado con datos sintéticos porque el proveedor no respondió."
      : null,
  };
}

export async function getRiskOverview(userId: string): Promise<RiskOverview> {
  const deployments = await listLiveDeployments(userId);

  let snapshot: DashboardSnapshot | null = null;
  let bridgeError: string | null = null;
  try {
    snapshot = await getDashboardSnapshot({ dailyLossLimitPct: 3 });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "No se pudo leer la cuenta de MetaTrader 5.";
    // En la web no hay puente local: no tiene sentido enseñar un error de
    // configuración que el usuario no puede resolver desde el navegador.
    const desktop = process.env.ORYON_DESKTOP_AUTOLOGIN === "true";
    bridgeError =
      !desktop && message.includes("ORYON_BRIDGE_TOKEN")
        ? "La cuenta de MetaTrader 5 solo está disponible en la app de escritorio."
        : message;
  }

  // Un desajuste de esquema en una tabla opcional no debe tumbar la pantalla
  // entera: cada consulta falla por separado y se muestra el resto.
  const [remoteBotResult, mirrorResult, telegramResult] = await Promise.allSettled([
    prisma.remoteBot.findUnique({
      where: { userId },
      select: { enabled: true, strategyName: true },
    }),
    prisma.mirrorLink.findUnique({
      where: { userId },
      select: {
        enabled: true,
        orders: { where: { status: "open" }, select: { id: true } },
      },
    }),
    prisma.telegramAccount.findUnique({
      where: { userId },
      select: { autoExecuteEnabled: true, status: true },
    }),
  ]);

  for (const [name, result] of [
    ["remoteBot", remoteBotResult],
    ["mirror", mirrorResult],
    ["telegram", telegramResult],
  ] as const) {
    if (result.status === "rejected") {
      logWarn("risk/query", {
        query: name,
        error:
          result.reason instanceof Error
            ? result.reason.message
            : String(result.reason),
      });
    }
  }

  const remoteBot =
    remoteBotResult.status === "fulfilled" ? remoteBotResult.value : null;
  const mirror = mirrorResult.status === "fulfilled" ? mirrorResult.value : null;
  const telegram =
    telegramResult.status === "fulfilled" ? telegramResult.value : null;

  const deploymentByMagic = new Map(
    deployments.map((deployment) => [deployment.magic, deployment]),
  );

  const positions: RiskPosition[] = (snapshot?.positions ?? []).map(
    (position) => {
      const deployment = deploymentByMagic.get(position.magic);
      const source: PositionSource =
        position.magic === TELEGRAM_MAGIC
          ? "telegram"
          : position.magic === MIRROR_MAGIC
            ? "mirror"
            : deployment
              ? "strategy"
              : "manual";

      return {
        ...position,
        source,
        managed: source !== "manual",
        strategyName: deployment?.strategyName,
      };
    },
  );

  const running = deployments.filter(
    (deployment) => deployment.status === "running",
  );

  const correlationTargets: Array<{ symbol: string; market: Market }> = [
    ...running.map((deployment) => ({
      symbol: dataSymbolFor(deployment.symbol),
      market: marketForBrokerSymbol(deployment.symbol),
    })),
    ...positions
      .filter((position) => position.managed)
      .map((position) => ({
        symbol: dataSymbolFor(position.symbol),
        market: marketForBrokerSymbol(position.symbol),
      })),
  ];

  let correlation: CorrelationResult | null = null;
  let correlationNote: string | null = null;
  try {
    const built = await buildCorrelation(correlationTargets);
    correlation = built.result;
    correlationNote = built.note;
  } catch (error) {
    logWarn("risk/correlation", {
      error: error instanceof Error ? error.message : String(error),
    });
    correlationNote = "No se pudo calcular la correlación en este momento.";
  }

  return {
    deployments,
    runningDeployments: running.length,
    configuredRiskPct: running.reduce(
      (sum, deployment) => sum + deployment.riskPct,
      0,
    ),
    tightestDailyLossPct:
      running.length > 0
        ? Math.min(...running.map((deployment) => deployment.maxDailyLossPct))
        : null,
    snapshot,
    summary: snapshot?.summary ?? null,
    bridgeError,
    positions,
    remoteBot,
    mirror: mirror
      ? { enabled: mirror.enabled, openOrders: mirror.orders.length }
      : null,
    telegram,
    correlation,
    correlationNote,
  };
}
