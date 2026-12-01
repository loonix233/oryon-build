import type { BacktestMetrics } from "@/lib/backtest/types";
import { prisma } from "@/lib/db";
import { ensurePublicLibrarySchema } from "@/lib/library/schema";
import {
  mergeTags,
  parseTagsInput,
  strategyScore,
} from "@/lib/library/strategies";
import { saveStrategy, type SaveStrategyResult } from "@/lib/persistence/mutations";
import { hashShareToken, newShareToken } from "@/lib/strategy/share";
import { validateStrategy } from "@/lib/strategy/schema";

export interface PublicationState {
  versionId: string;
  version: number;
  isPublic: boolean;
  title: string;
  summary: string;
  tags: string[];
  publishedAt: string | null;
  publicUrl: string | null;
  metrics: {
    netProfitPct: number;
    maxDrawdownPct: number;
    totalTrades: number;
    winRatePct: number;
    sharpe: number | null;
    hasMetrics: boolean;
  };
}

export interface PublishInput {
  versionId: string;
  title?: string;
  summary?: string;
  tags?: unknown;
}

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function metricsFromRun(
  run: {
    netProfitPct: number;
    maxDrawdownPct: number;
    totalTrades: number;
    winRatePct: number;
    metrics: unknown;
  } | null,
) {
  const metrics = run
    ? (run.metrics as Partial<BacktestMetrics> | null)
    : null;
  return {
    netProfitPct: run?.netProfitPct ?? 0,
    maxDrawdownPct: run?.maxDrawdownPct ?? 0,
    totalTrades: run?.totalTrades ?? 0,
    winRatePct: run?.winRatePct ?? 0,
    sharpe:
      typeof metrics?.sharpe === "number" && Number.isFinite(metrics.sharpe)
        ? metrics.sharpe
        : null,
    hasMetrics: Boolean(run),
  };
}

async function ownedVersion(
  userId: string,
  strategyId: string,
  versionId: string,
) {
  return prisma.strategyVersion.findFirst({
    where: { id: versionId, strategyId, strategy: { userId } },
    select: {
      id: true,
      version: true,
      definition: true,
      strategy: { select: { name: true, description: true } },
      runs: {
        orderBy: { startedAt: "desc" },
        take: 1,
        select: {
          netProfitPct: true,
          maxDrawdownPct: true,
          totalTrades: true,
          winRatePct: true,
          metrics: true,
        },
      },
      share: {
        select: {
          id: true,
          isPublic: true,
          title: true,
          summary: true,
          tags: true,
          publishedAt: true,
        },
      },
    },
  });
}

export async function getPublicationState(
  userId: string,
  strategyId: string,
  versionId: string,
): Promise<PublicationState | null> {
  await ensurePublicLibrarySchema();
  const version = await ownedVersion(userId, strategyId, versionId);
  if (!version) return null;
  const validation = validateStrategy(version.definition);
  if (!validation.ok) return null;

  const metrics = metricsFromRun(version.runs[0] ?? null);
  const share = version.share;
  return {
    versionId: version.id,
    version: version.version,
    isPublic: share?.isPublic ?? false,
    title: share?.title || version.strategy.name,
    summary: share?.summary || version.strategy.description,
    tags: mergeTags(share?.tags, validation.strategy),
    publishedAt: share?.publishedAt?.toISOString() ?? null,
    publicUrl: share?.isPublic ? `/biblioteca/${share.id}` : null,
    metrics,
  };
}

/**
 * Estado público de varias versiones en una sola consulta. Evita el N+1 de
 * la biblioteca, que pedía la publicación de cada estrategia por separado.
 */
export async function getPublicationFlags(
  userId: string,
  versionIds: string[],
): Promise<Map<string, boolean>> {
  if (versionIds.length === 0) return new Map();
  await ensurePublicLibrarySchema();
  const shares = await prisma.strategyShare.findMany({
    where: {
      versionId: { in: versionIds },
      version: { strategy: { userId } },
    },
    select: { versionId: true, isPublic: true },
  });
  return new Map(shares.map((share) => [share.versionId, share.isPublic]));
}

export async function publishStrategy(
  userId: string,
  strategyId: string,
  input: PublishInput,
): Promise<PublicationState | null> {
  await ensurePublicLibrarySchema();
  const version = await ownedVersion(userId, strategyId, input.versionId);
  if (!version) return null;
  const validation = validateStrategy(version.definition);
  if (!validation.ok) return null;

  const strategy = validation.strategy;
  const run = version.runs[0] ?? null;
  const metrics = metricsFromRun(run);
  const tags = mergeTags("", strategy, parseTagsInput(input.tags));
  const title = clean(input.title, 120) || strategy.name;
  const summary = clean(input.summary, 500) || strategy.description;
  const score = strategyScore(metrics);

  const share = await prisma.strategyShare.upsert({
    where: { versionId: version.id },
    create: {
      versionId: version.id,
      tokenHash: hashShareToken(newShareToken()),
      isPublic: true,
      title,
      summary,
      tags: tags.join(","),
      publishedAt: new Date(),
      netProfitPct: metrics.netProfitPct,
      maxDrawdownPct: metrics.maxDrawdownPct,
      totalTrades: metrics.totalTrades,
      winRatePct: metrics.winRatePct,
      sharpe: metrics.sharpe,
      score,
    },
    update: {
      isPublic: true,
      title,
      summary,
      tags: tags.join(","),
      publishedAt: new Date(),
      netProfitPct: metrics.netProfitPct,
      maxDrawdownPct: metrics.maxDrawdownPct,
      totalTrades: metrics.totalTrades,
      winRatePct: metrics.winRatePct,
      sharpe: metrics.sharpe,
      score,
    },
    select: { id: true },
  });

  return getPublicationState(userId, strategyId, version.id).then((state) =>
    state
      ? { ...state, publicUrl: `/biblioteca/${share.id}` }
      : null,
  );
}

export async function unpublishStrategy(
  userId: string,
  strategyId: string,
  versionId: string,
): Promise<boolean> {
  await ensurePublicLibrarySchema();
  const version = await ownedVersion(userId, strategyId, versionId);
  if (!version?.share) return false;
  await prisma.strategyShare.update({
    where: { id: version.share.id },
    data: { isPublic: false },
  });
  return true;
}

export async function clonePublicStrategy(
  shareId: string,
  userId: string,
): Promise<SaveStrategyResult & { authorName?: string }> {
  await ensurePublicLibrarySchema();
  const share = await prisma.strategyShare.findFirst({
    where: { id: shareId, isPublic: true },
    select: {
      id: true,
      version: {
        select: {
          definition: true,
          strategy: {
            select: {
              name: true,
              user: { select: { name: true } },
            },
          },
        },
      },
    },
  });
  if (!share) {
    return { ok: false, error: "La estrategia pública ya no existe." };
  }

  const validation = validateStrategy(share.version.definition);
  if (!validation.ok) {
    return {
      ok: false,
      error: "La definición pública no es válida.",
      issues: validation.errors,
    };
  }

  const authorName = share.version.strategy.user.name || "Oryon";
  const result = await saveStrategy(userId, {
    definition: validation.strategy,
    name: `${validation.strategy.name} (clon)`.slice(0, 80),
    message: `Clonada de la biblioteca pública de ${authorName}`,
  });

  if (result.ok) {
    await prisma.strategyShare
      .update({ where: { id: share.id }, data: { clones: { increment: 1 } } })
      .catch(() => undefined);
  }

  return { ...result, authorName };
}
