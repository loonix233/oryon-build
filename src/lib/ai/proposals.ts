import type { AiChartPlan } from "@/lib/ai/chart-plan";
import { resolvePaperPlan } from "@/lib/ai/paper";
import { prisma } from "@/lib/db";
import { loadCandles, type DataSource } from "@/lib/market/data";
import {
  TIMEFRAME_MINUTES,
  type Market,
  type Timeframe,
} from "@/lib/market/types";

/**
 * Persistencia y evaluación de las propuestas del operador IA.
 *
 * Cada propuesta se guarda al generarse. Las que usan datos reales se resuelven
 * bajo demanda con las velas posteriores: entrada, stop, objetivo o caducidad.
 * No hay órdenes ni dinero de por medio.
 */

const RESOLVE_BARS = 1_200;
const MAX_RESOLVE_AGE_MS = 45 * 24 * 60 * 60 * 1000;
const MAX_PENDING = 200;
const DEFAULT_LIMIT = 60;

export interface AiProposalSummary {
  id: string;
  createdAt: Date;
  symbol: string;
  market: string;
  timeframe: string;
  dataSource: string;
  provider: string;
  model: string;
  action: string;
  entry: number | null;
  stop: number | null;
  target: number | null;
  confidence: number;
  horizon: string;
  rationale: string;
  invalidation: string;
  status: string;
  exitPrice: number | null;
  exitPct: number | null;
  enteredAt: Date | null;
  resolvedAt: Date | null;
  strategyId: string | null;
  strategyName: string;
}

export interface AiProposalStats {
  total: number;
  directional: number;
  tracked: number;
  open: number;
  wins: number;
  losses: number;
  expired: number;
  /** Aciertos sobre operaciones cerradas por stop u objetivo. */
  hitRatePct: number | null;
  /** Resultado medio en % de las propuestas con salida registrada. */
  avgResultPct: number | null;
}

export interface CreateAiProposalInput {
  strategyName: string;
  versionId: string | null;
  symbol: string;
  market: Market;
  timeframe: Timeframe;
  dataSource: DataSource;
  provider: string;
  model: string;
  plan: AiChartPlan;
  lastClose: number;
  lastBarTime: number;
}

export async function createAiProposal(
  userId: string,
  input: CreateAiProposalInput,
): Promise<string> {
  const { plan } = input;

  const created = await prisma.aiProposal.create({
    data: {
      userId,
      versionId: input.versionId,
      strategyName: input.strategyName,
      symbol: input.symbol,
      market: input.market,
      timeframe: input.timeframe,
      dataSource: input.dataSource,
      provider: input.provider,
      model: input.model,
      action: plan.action,
      entry: plan.entry,
      stop: plan.stop,
      target: plan.target,
      confidence: plan.confidence,
      horizon: plan.horizon,
      rationale: plan.rationale,
      invalidation: plan.invalidation,
      lastClose: input.lastClose,
      lastBarTime: new Date(input.lastBarTime),
      status:
        plan.action === "wait"
          ? "wait"
          : input.dataSource === "synthetic"
            ? "untracked"
            : "open",
    },
    select: { id: true },
  });

  return created.id;
}

/**
 * Resuelve las propuestas abiertas de un usuario. Se agrupan por activo y
 * temporalidad para descargar las velas una sola vez por grupo.
 */
async function resolvePending(userId: string): Promise<void> {
  const pending = await prisma.aiProposal.findMany({
    where: {
      userId,
      status: { in: ["open", "entered"] },
      createdAt: { gte: new Date(Date.now() - MAX_RESOLVE_AGE_MS) },
    },
    orderBy: { createdAt: "asc" },
    take: MAX_PENDING,
  });

  if (pending.length === 0) return;

  const groups = new Map<string, typeof pending>();

  for (const proposal of pending) {
    const key = `${proposal.symbol}|${proposal.timeframe}|${proposal.dataSource}`;
    const list = groups.get(key) ?? [];
    list.push(proposal);
    groups.set(key, list);
  }

  await Promise.all(
    [...groups.values()].map(async (group) => {
      const first = group[0];
      const timeframe = first.timeframe as Timeframe;
      const minutes = TIMEFRAME_MINUTES[timeframe];

      if (!minutes) return;

      const now = Date.now();
      const resolvable = group.filter((proposal) => {
        const bars = Math.ceil(
          (now - proposal.lastBarTime.getTime()) / (minutes * 60_000),
        );
        return bars <= RESOLVE_BARS;
      });

      const tooOld = group.filter(
        (proposal) => !resolvable.includes(proposal),
      );

      if (tooOld.length > 0) {
        await prisma.aiProposal.updateMany({
          where: { id: { in: tooOld.map((proposal) => proposal.id) } },
          data: { status: "expired", resolvedAt: new Date() },
        });
      }

      if (resolvable.length === 0) return;

      let candles;

      try {
        const loaded = await loadCandles(
          {
            symbol: first.symbol,
            market: first.market as Market,
            timeframe,
            bars: RESOLVE_BARS,
          },
          first.dataSource as DataSource,
        );

        // Si el proveedor cae al generador sintético, no se resuelve: sería
        // medir la propuesta con datos que no son los del mercado.
        if (loaded.source !== "real") return;

        candles = loaded.candles.map((candle) => ({
          time: candle.time,
          open: candle.open,
          high: candle.high,
          low: candle.low,
          close: candle.close,
        }));
      } catch {
        return;
      }

      for (const proposal of resolvable) {
        if (
          (proposal.action !== "long" && proposal.action !== "short") ||
          proposal.entry === null ||
          proposal.stop === null ||
          proposal.target === null
        ) {
          continue;
        }

        const resolution = resolvePaperPlan(
          {
            action: proposal.action,
            entry: proposal.entry,
            stop: proposal.stop,
            target: proposal.target,
            lastClose: proposal.lastClose,
            lastBarTime: proposal.lastBarTime.getTime(),
          },
          candles,
        );

        if (resolution.status === "open") continue;

        await prisma.aiProposal.updateMany({
          where: {
            id: proposal.id,
            status: { in: ["open", "entered"] },
          },
          data: {
            status: resolution.status,
            exitPrice: resolution.exitPrice,
            exitPct: resolution.exitPct,
            enteredAt: resolution.enteredAt
              ? new Date(resolution.enteredAt)
              : proposal.enteredAt,
            resolvedAt: resolution.resolvedAt
              ? new Date(resolution.resolvedAt)
              : null,
          },
        });
      }
    }),
  );
}

function computeStats(
  rows: Array<{ action: string; status: string; exitPct: number | null }>,
): AiProposalStats {
  const directional = rows.filter((row) => row.action !== "wait");
  const tracked = directional.filter((row) => row.status !== "untracked");
  const wins = rows.filter((row) => row.status === "hit_target").length;
  const losses = rows.filter((row) => row.status === "hit_stop").length;
  const closed = wins + losses;

  const results = rows
    .map((row) => row.exitPct)
    .filter((value): value is number => value !== null);

  return {
    total: rows.length,
    directional: directional.length,
    tracked: tracked.length,
    open: rows.filter(
      (row) => row.status === "open" || row.status === "entered",
    ).length,
    wins,
    losses,
    expired: rows.filter((row) => row.status === "expired").length,
    hitRatePct: closed > 0 ? (wins / closed) * 100 : null,
    avgResultPct:
      results.length > 0
        ? results.reduce((total, value) => total + value, 0) / results.length
        : null,
  };
}

export async function listAiProposals(
  userId: string,
  limit = DEFAULT_LIMIT,
): Promise<{ proposals: AiProposalSummary[]; stats: AiProposalStats }> {
  await resolvePending(userId);

  const [rows, statRows] = await Promise.all([
    prisma.aiProposal.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        version: {
          select: {
            strategyId: true,
            strategy: { select: { name: true } },
          },
        },
      },
    }),
    prisma.aiProposal.findMany({
      where: { userId },
      select: { action: true, status: true, exitPct: true },
    }),
  ]);

  const proposals: AiProposalSummary[] = rows.map((row) => ({
    id: row.id,
    createdAt: row.createdAt,
    symbol: row.symbol,
    market: row.market,
    timeframe: row.timeframe,
    dataSource: row.dataSource,
    provider: row.provider,
    model: row.model,
    action: row.action,
    entry: row.entry,
    stop: row.stop,
    target: row.target,
    confidence: row.confidence,
    horizon: row.horizon,
    rationale: row.rationale,
    invalidation: row.invalidation,
    status: row.status,
    exitPrice: row.exitPrice,
    exitPct: row.exitPct,
    enteredAt: row.enteredAt,
    resolvedAt: row.resolvedAt,
    strategyId: row.version?.strategyId ?? null,
    strategyName: row.strategyName || row.version?.strategy.name || "",
  }));

  return { proposals, stats: computeStats(statRows) };
}
