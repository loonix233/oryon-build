import type { Market } from "@/lib/market/types";
import { prisma } from "@/lib/db";
import { ensureExecutionSchema } from "@/lib/execution/schema";
import { marketForBrokerSymbol } from "@/lib/live/symbols";
import { toNumber } from "@/lib/money";
import { logWarn } from "@/lib/observability/logger";

/**
 * Calidad de ejecución: lo que pasó de verdad al enviar una orden.
 *
 * Cada muestra guarda el precio de referencia (el tick que veía Oryon justo
 * antes de enviar), el precio de fill, el spread, la latencia, el retcode y la
 * sesión de mercado. Los rechazos también se guardan, para que el fill rate no
 * sea un número inflado.
 */

export type ExecutionAction = "open" | "close";
export type ExecutionMode = "live" | "dry";

export interface ExecutionSampleInput {
  userId: string;
  deploymentId?: string;
  versionId?: string;
  symbol: string;
  mode?: ExecutionMode;
  action: ExecutionAction;
  side?: string;
  ticket?: string;
  requestedPrice: number;
  filledPrice: number;
  volume: number;
  spread?: number;
  spreadPct?: number;
  latencyMs: number;
  retcode?: number;
  ok: boolean;
  reason?: string;
  requestedAt?: Date;
  market?: Market;
}

export function tradingSession(date: Date, market?: Market): string {
  const resolved = market ?? "forex";
  if (resolved === "crypto") return "24/7";

  const day = date.getUTCDay();
  const hour = date.getUTCHours();

  // El forex abre el domingo a las 22:00 UTC y cierra el viernes a esa hora.
  if (day === 6) return "fuera";
  if (day === 0 && hour < 22) return "fuera";
  if (day === 5 && hour >= 22) return "fuera";

  if (hour >= 13 && hour < 16) return "solapamiento";
  if (hour >= 8 && hour < 13) return "londres";
  if (hour >= 16 && hour < 21) return "nueva york";
  if (hour >= 22 || hour < 8) return "asia";
  return "fuera";
}

export function sessionForSymbol(symbol: string, date: Date): string {
  return tradingSession(date, marketForBrokerSymbol(symbol));
}

export function spreadFromTick(tick: { bid: number; ask: number }): {
  spread: number;
  spreadPct: number;
} {
  const spread = Math.max(0, tick.ask - tick.bid);
  const mid = (tick.ask + tick.bid) / 2;
  return {
    spread,
    spreadPct: mid > 0 ? (spread / mid) * 100 : 0,
  };
}

/**
 * Slippage adverso en %. Positivo = el fill fue peor que la referencia.
 * - Abrir largo: fill por encima del ask.
 * - Abrir corto: fill por debajo del bid.
 * - Cerrar largo: venta por debajo del bid.
 * - Cerrar corto: compra por encima del ask.
 */
export function adverseSlippagePct(
  action: ExecutionAction,
  side: string,
  requestedPrice: number,
  filledPrice: number,
): number {
  if (!(requestedPrice > 0) || !(filledPrice > 0)) return 0;
  const raw =
    action === "open"
      ? side === "long"
        ? (filledPrice - requestedPrice) / requestedPrice
        : (requestedPrice - filledPrice) / requestedPrice
      : side === "long"
        ? (requestedPrice - filledPrice) / requestedPrice
        : (filledPrice - requestedPrice) / requestedPrice;
  return raw * 100;
}

export async function recordExecutionSample(
  input: ExecutionSampleInput,
): Promise<void> {
  try {
    await ensureExecutionSchema();
    const requestedAt = input.requestedAt ?? new Date();
    const market =
      input.market ??
      (marketForBrokerSymbol(input.symbol) === "crypto" ? "crypto" : "forex");
    const session = tradingSession(requestedAt, market);
    const slippagePct = input.ok
      ? adverseSlippagePct(
          input.action,
          input.side ?? "",
          input.requestedPrice,
          input.filledPrice,
        )
      : 0;

    await prisma.executionSample.create({
      data: {
        userId: input.userId,
        deploymentId: input.deploymentId ?? "",
        versionId: input.versionId ?? "",
        symbol: input.symbol.slice(0, 40),
        mode: input.mode ?? "live",
        action: input.action,
        side: input.side ?? "",
        ticket: (input.ticket ?? "").slice(0, 40),
        requestedPrice: Number.isFinite(input.requestedPrice)
          ? input.requestedPrice
          : 0,
        filledPrice: Number.isFinite(input.filledPrice) ? input.filledPrice : 0,
        volume: Number.isFinite(input.volume) ? input.volume : 0,
        spread: Number.isFinite(input.spread) ? input.spread ?? 0 : 0,
        spreadPct: Number.isFinite(input.spreadPct) ? input.spreadPct ?? 0 : 0,
        slippagePct: Number.isFinite(slippagePct) ? slippagePct : 0,
        latencyMs: Math.max(0, Math.round(input.latencyMs)),
        retcode: Math.trunc(input.retcode ?? 0),
        ok: input.ok,
        reason: (input.reason ?? "").slice(0, 300),
        session,
        requestedAt,
      },
    });
  } catch (error) {
    logWarn("execution/record", {
      userId: input.userId,
      symbol: input.symbol,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

/**
 * Igual que `recordExecutionSample`, pero resolviendo usuario y versión desde
 * el despliegue. Se llama en segundo plano: no debe frenar el ciclo del bot.
 */
export async function recordDeploymentExecution(
  deploymentId: string,
  input: Omit<ExecutionSampleInput, "userId" | "deploymentId" | "versionId" | "symbol">,
): Promise<void> {
  try {
    const deployment = await prisma.deployment.findUnique({
      where: { id: deploymentId },
      select: { userId: true, versionId: true, symbol: true, mode: true },
    });
    if (!deployment) return;

    await recordExecutionSample({
      ...input,
      userId: deployment.userId,
      deploymentId,
      versionId: deployment.versionId,
      symbol: deployment.symbol,
      mode: input.mode ?? (deployment.mode === "live" ? "live" : "dry"),
      market: marketForBrokerSymbol(deployment.symbol),
    });
  } catch (error) {
    logWarn("execution/record-deployment", {
      deploymentId,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

export function percentile(values: number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((left, right) => left - right);
  const index = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((p / 100) * sorted.length) - 1),
  );
  return sorted[index];
}

export function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export interface SessionQuality {
  session: string;
  attempts: number;
  fills: number;
  rejects: number;
  fillRatePct: number;
  avgSlippagePct: number | null;
  avgSpreadPct: number | null;
  avgLatencyMs: number | null;
}

export interface ExecutionQualitySummary {
  attempts: number;
  fills: number;
  rejects: number;
  fillRatePct: number;
  rejectRatePct: number;
  avgSlippagePct: number | null;
  medianSlippagePct: number | null;
  p95SlippagePct: number | null;
  avgSpreadPct: number | null;
  avgLatencyMs: number | null;
  medianLatencyMs: number | null;
  p95LatencyMs: number | null;
  bySession: SessionQuality[];
}

export function summarizeExecutions(
  samples: Array<{
    ok: boolean;
    action: string;
    session: string;
    slippagePct: number | { toNumber(): number };
    spreadPct: number | { toNumber(): number };
    latencyMs: number;
  }>,
): ExecutionQualitySummary {
  const attempts = samples.length;
  const fillsList = samples.filter((sample) => sample.ok);
  const rejects = attempts - fillsList.length;
  const slippageValues = fillsList.map((sample) => toNumber(sample.slippagePct));
  const spreadValues = samples
    .map((sample) => toNumber(sample.spreadPct))
    .filter((value) => value > 0);
  const latencyValues = samples.map((sample) => sample.latencyMs);

  const sessions = new Map<string, typeof samples>();
  for (const sample of samples) {
    const key = sample.session || "fuera";
    const list = sessions.get(key) ?? [];
    list.push(sample);
    sessions.set(key, list);
  }

  const bySession: SessionQuality[] = [...sessions.entries()]
    .map(([session, list]) => {
      const sessionFills = list.filter((sample) => sample.ok);
      return {
        session,
        attempts: list.length,
        fills: sessionFills.length,
        rejects: list.length - sessionFills.length,
        fillRatePct:
          list.length > 0 ? (sessionFills.length / list.length) * 100 : 0,
        avgSlippagePct: mean(
          sessionFills.map((sample) => toNumber(sample.slippagePct)),
        ),
        avgSpreadPct: mean(
          list
            .map((sample) => toNumber(sample.spreadPct))
            .filter((value) => value > 0),
        ),
        avgLatencyMs: mean(list.map((sample) => sample.latencyMs)),
      };
    })
    .sort((left, right) => right.attempts - left.attempts);

  return {
    attempts,
    fills: fillsList.length,
    rejects,
    fillRatePct: attempts > 0 ? (fillsList.length / attempts) * 100 : 0,
    rejectRatePct: attempts > 0 ? (rejects / attempts) * 100 : 0,
    avgSlippagePct: mean(slippageValues),
    medianSlippagePct: percentile(slippageValues, 50),
    p95SlippagePct: percentile(slippageValues, 95),
    avgSpreadPct: mean(spreadValues),
    avgLatencyMs: mean(latencyValues),
    medianLatencyMs: percentile(latencyValues, 50),
    p95LatencyMs: percentile(latencyValues, 95),
    bySession,
  };
}
