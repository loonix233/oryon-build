import { prisma } from "@/lib/db";
import type { Strategy } from "@/lib/strategy/schema";

/**
 * Modo local de un solo usuario: todavía no hay autenticación. Todas las
 * estrategias cuelgan de esta cuenta para que el esquema ya sea multiusuario.
 */
export const LOCAL_USER_EMAIL = "local@oryon.local";

export async function getLocalUser() {
  const existing = await prisma.user.findUnique({
    where: { email: LOCAL_USER_EMAIL },
  });
  if (existing) return existing;

  return prisma.user.upsert({
    where: { email: LOCAL_USER_EMAIL },
    update: {},
    create: { email: LOCAL_USER_EMAIL, name: "Espacio local" },
  });
}

export interface RunSummary {
  id: string;
  startedAt: Date;
  finishedAt: Date | null;
  dataSource: string;
  provider: string;
  symbol: string;
  timeframe: string;
  bars: number;
  netProfitPct: number;
  maxDrawdownPct: number;
  totalTrades: number;
  winRatePct: number;
}

export interface VersionSummary {
  id: string;
  version: number;
  createdAt: Date;
  message: string;
  createdBy: string;
  runCount: number;
  latestRun: RunSummary | null;
}

export interface StrategySummary {
  id: string;
  name: string;
  description: string;
  createdAt: Date;
  updatedAt: Date;
  market: string;
  symbol: string;
  timeframe: string;
  versionCount: number;
  latestVersion: VersionSummary | null;
}

export interface StrategyDetail extends StrategySummary {
  versions: VersionSummary[];
}

const runSelect = {
  id: true,
  startedAt: true,
  finishedAt: true,
  dataSource: true,
  provider: true,
  symbol: true,
  timeframe: true,
  bars: true,
  netProfitPct: true,
  maxDrawdownPct: true,
  totalTrades: true,
  winRatePct: true,
} as const;

function readMeta(definition: unknown): {
  market: string;
  symbol: string;
  timeframe: string;
} {
  const value = definition as Partial<Strategy> | null;
  return {
    market: value?.market ?? "—",
    symbol: value?.symbol ?? "—",
    timeframe: value?.timeframe ?? "—",
  };
}

export async function getStrategySummaries(): Promise<StrategySummary[]> {
  const user = await getLocalUser();

  const rows = await prisma.strategy.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
    include: {
      versions: {
        orderBy: { version: "desc" },
        include: {
          _count: { select: { runs: true } },
          runs: { orderBy: { startedAt: "desc" }, take: 1, select: runSelect },
        },
      },
    },
  });

  return rows.map((row) => {
    const latest = row.versions[0];
    const meta = readMeta(latest?.definition);

    return {
      id: row.id,
      name: row.name,
      description: row.description,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      ...meta,
      versionCount: row.versions.length,
      latestVersion: latest
        ? {
            id: latest.id,
            version: latest.version,
            createdAt: latest.createdAt,
            message: latest.message,
            createdBy: latest.createdBy,
            runCount: latest._count.runs,
            latestRun: latest.runs[0] ?? null,
          }
        : null,
    };
  });
}

export async function getStrategyDetail(
  strategyId: string,
): Promise<StrategyDetail | null> {
  const user = await getLocalUser();

  const row = await prisma.strategy.findFirst({
    where: { id: strategyId, userId: user.id },
    include: {
      versions: {
        orderBy: { version: "asc" },
        include: {
          _count: { select: { runs: true } },
          runs: { orderBy: { startedAt: "desc" }, take: 1, select: runSelect },
        },
      },
    },
  });

  if (!row) return null;

  const versions: VersionSummary[] = row.versions.map((version) => ({
    id: version.id,
    version: version.version,
    createdAt: version.createdAt,
    message: version.message,
    createdBy: version.createdBy,
    runCount: version._count.runs,
    latestRun: version.runs[0] ?? null,
  }));

  const latest = versions.at(-1) ?? null;
  const latestDefinition = row.versions.at(-1)?.definition;

  return {
    id: row.id,
    name: row.name,
    description: row.description,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    ...readMeta(latestDefinition),
    versionCount: versions.length,
    latestVersion: latest,
    versions,
  };
}

export interface LoadedStrategy {
  strategy: Strategy;
  saved: {
    strategyId: string;
    versionId: string;
    version: number;
    name: string;
  };
}

/** Carga una versión concreta (por id de versión) o la última de una estrategia. */
export async function loadStrategyForLab(
  params: { versionId?: string; strategyId?: string },
): Promise<LoadedStrategy | null> {
  const user = await getLocalUser();

  const version = await prisma.strategyVersion.findFirst({
    where: params.versionId
      ? { id: params.versionId, strategy: { userId: user.id } }
      : {
          strategyId: params.strategyId ?? "__none__",
          strategy: { userId: user.id },
        },
    orderBy: { version: "desc" },
    include: { strategy: true },
  });

  if (!version) return null;

  return {
    strategy: version.definition as unknown as Strategy,
    saved: {
      strategyId: version.strategyId,
      versionId: version.id,
      version: version.version,
      name: version.strategy.name,
    },
  };
}

