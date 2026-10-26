import { prisma } from "@/lib/db";
import type { EquityPoint } from "@/lib/backtest/types";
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
  latestStrategy: Strategy | null;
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
    latestStrategy: (latestDefinition as unknown as Strategy) ?? null,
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

export interface RunOption {
  id: string;
  versionId: string;
  version: number;
  versionMessage: string;
  startedAt: Date;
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

export interface ComparisonRun extends RunOption {
  metrics: Record<string, number | null>;
  equityCurve: EquityPoint[];
}

function parseMetrics(value: unknown): Record<string, number | null> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};

  const out: Record<string, number | null> = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (typeof raw === "number" && Number.isFinite(raw)) out[key] = raw;
    else if (raw === null) out[key] = null;
  }
  return out;
}

function parseCurve(value: unknown): EquityPoint[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((point) => {
    if (!point || typeof point !== "object") return [];
    const { time, equity, drawdownPct } = point as Record<string, unknown>;
    if (
      typeof time !== "number" ||
      typeof equity !== "number" ||
      typeof drawdownPct !== "number" ||
      !Number.isFinite(equity)
    ) {
      return [];
    }
    return [{ time, equity, drawdownPct }];
  });
}

/** Todas las ejecuciones de una estrategia, de la más reciente a la más antigua. */
export async function getStrategyRuns(
  strategyId: string,
): Promise<RunOption[]> {
  const user = await getLocalUser();

  const rows = await prisma.backtestRun.findMany({
    where: { version: { strategyId, strategy: { userId: user.id } } },
    orderBy: { startedAt: "desc" },
    select: {
      ...runSelect,
      versionId: true,
      version: { select: { version: true, message: true } },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    versionId: row.versionId,
    version: row.version.version,
    versionMessage: row.version.message,
    startedAt: row.startedAt,
    dataSource: row.dataSource,
    provider: row.provider,
    symbol: row.symbol,
    timeframe: row.timeframe,
    bars: row.bars,
    netProfitPct: row.netProfitPct,
    maxDrawdownPct: row.maxDrawdownPct,
    totalTrades: row.totalTrades,
    winRatePct: row.winRatePct,
  }));
}

/**
 * Carga las ejecuciones pedidas con su curva de equity. Ignora ids que no
 * pertenezcan a la estrategia y respeta el orden solicitado.
 */
export async function getRunsForComparison(
  strategyId: string,
  runIds: string[],
): Promise<ComparisonRun[]> {
  if (runIds.length === 0) return [];

  const user = await getLocalUser();

  const rows = await prisma.backtestRun.findMany({
    where: {
      id: { in: runIds },
      version: { strategyId, strategy: { userId: user.id } },
    },
    select: {
      ...runSelect,
      versionId: true,
      metrics: true,
      equityCurve: true,
      version: { select: { version: true, message: true } },
    },
  });

  const byId = new Map(rows.map((row) => [row.id, row]));

  return runIds.flatMap((id) => {
    const row = byId.get(id);
    if (!row) return [];

    return [
      {
        id: row.id,
        versionId: row.versionId,
        version: row.version.version,
        versionMessage: row.version.message,
        startedAt: row.startedAt,
        dataSource: row.dataSource,
        provider: row.provider,
        symbol: row.symbol,
        timeframe: row.timeframe,
        bars: row.bars,
        netProfitPct: row.netProfitPct,
        maxDrawdownPct: row.maxDrawdownPct,
        totalTrades: row.totalTrades,
        winRatePct: row.winRatePct,
        metrics: parseMetrics(row.metrics),
        equityCurve: parseCurve(row.equityCurve),
      },
    ];
  });
}


