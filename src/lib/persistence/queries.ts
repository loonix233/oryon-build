import { prisma } from "@/lib/db";
import type { EquityPoint } from "@/lib/backtest/types";
import { diffStrategies, type StrategyChange } from "@/lib/strategy/diff";
import type { Strategy } from "@/lib/strategy/schema";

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

export interface TesterRunSummary {
  symbol: string;
  timeframe: string;
  model: string;
  currency: string;
  netProfit: number;
  netProfitPct: number;
  maxDrawdownPct: number;
  totalTrades: number;
  winRatePct: number;
  profitFactor: number;
  sharpeRatio: number;
  expectedPayoff: number;
  recoveryFactor: number;
  historyQuality: number;
  bars: number;
  ticks: number;
  fromDate: Date | null;
  toDate: Date | null;
  createdAt: Date;
}

export interface TesterJobSummary {
  id: string;
  status: string;
  requestedAt: Date;
  startedAt: Date | null;
  finishedAt: Date | null;
  lastError: string;
  params: Record<string, unknown>;
  run: TesterRunSummary | null;
}

export interface VersionSummary {
  id: string;
  version: number;
  createdAt: Date;
  message: string;
  createdBy: string;
  runCount: number;
  latestRun: RunSummary | null;
  tester: TesterJobSummary | null;
  /** Cambios frente a la versión anterior, ya legibles para la interfaz. */
  changes: StrategyChange[];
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
  /** Definición de la última versión: permite iniciarla desde la tarjeta. */
  latestStrategy?: Strategy | null;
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

const testerSelect = {
  id: true,
  status: true,
  requestedAt: true,
  startedAt: true,
  finishedAt: true,
  lastError: true,
  params: true,
  run: {
    select: {
      symbol: true,
      timeframe: true,
      model: true,
      currency: true,
      netProfit: true,
      netProfitPct: true,
      maxDrawdownPct: true,
      totalTrades: true,
      winRatePct: true,
      profitFactor: true,
      sharpeRatio: true,
      expectedPayoff: true,
      recoveryFactor: true,
      historyQuality: true,
      bars: true,
      ticks: true,
      fromDate: true,
      toDate: true,
      createdAt: true,
    },
  },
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

export async function getStrategySummaries(
  userId: string,
): Promise<StrategySummary[]> {
  const rows = await prisma.strategy.findMany({
    where: { userId },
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
            tester: null,
            changes: [],
          }
        : null,
      latestStrategy: (latest?.definition as unknown as Strategy) ?? null,
    };
  });
}

/**
 * Solo lo necesario para publicar: nombre y última versión. Evita cargar todas
 * las versiones, sus definiciones y sus backtests en la biblioteca.
 */
export async function getStrategyPublishCandidates(
  userId: string,
): Promise<
  Array<{ id: string; name: string; versionId: string | null }>
> {
  const rows = await prisma.strategy.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      name: true,
      versions: {
        orderBy: { version: "desc" },
        take: 1,
        select: { id: true },
      },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    versionId: row.versions[0]?.id ?? null,
  }));
}

export interface PortfolioVersionOption {
  id: string;
  version: number;
  createdAt: Date;
  message: string;
  market: string;
  symbol: string;
  timeframe: string;
}

export interface PortfolioStrategyOption {
  id: string;
  name: string;
  description: string;
  versions: PortfolioVersionOption[];
}

/**
 * Estrategias y versiones que el usuario puede combinar en una cartera.
 * Se devuelven todas las versiones para poder probar una cartera con la
 * versión exacta que quieras, no solo con la última.
 */
export async function getPortfolioCandidates(
  userId: string,
): Promise<PortfolioStrategyOption[]> {
  const rows = await prisma.strategy.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    include: {
      versions: {
        orderBy: { version: "desc" },
        select: {
          id: true,
          version: true,
          createdAt: true,
          message: true,
          definition: true,
        },
      },
    },
  });

  return rows.flatMap((row) => {
    const versions = row.versions.map((version) => ({
      id: version.id,
      version: version.version,
      createdAt: version.createdAt,
      message: version.message,
      ...readMeta(version.definition),
    }));

    if (versions.length === 0) return [];
    return [
      {
        id: row.id,
        name: row.name,
        description: row.description,
        versions,
      },
    ];
  });
}

export async function getStrategyDetail(
  userId: string,
  strategyId: string,
): Promise<StrategyDetail | null> {
  const row = await prisma.strategy.findFirst({
    where: { id: strategyId, userId },
    include: {
      versions: {
        orderBy: { version: "asc" },
        include: {
          _count: { select: { runs: true } },
          runs: { orderBy: { startedAt: "desc" }, take: 1, select: runSelect },
          testerJobs: {
            orderBy: { requestedAt: "desc" },
            take: 1,
            select: testerSelect,
          },
        },
      },
    },
  });

  if (!row) return null;

  let previousDefinition: Strategy | null = null;
  const versions: VersionSummary[] = row.versions.map((version) => {
    const definition = version.definition as unknown as Strategy;
    const changes = diffStrategies(previousDefinition, definition);
    previousDefinition = definition;

    return {
      id: version.id,
      version: version.version,
      createdAt: version.createdAt,
      message: version.message,
      createdBy: version.createdBy,
      runCount: version._count.runs,
      latestRun: version.runs[0] ?? null,
      changes,
      tester: version.testerJobs[0]
        ? {
            id: version.testerJobs[0].id,
            status: version.testerJobs[0].status,
            requestedAt: version.testerJobs[0].requestedAt,
            startedAt: version.testerJobs[0].startedAt,
            finishedAt: version.testerJobs[0].finishedAt,
            lastError: version.testerJobs[0].lastError,
            params:
              (version.testerJobs[0].params as Record<string, unknown> | null) ??
              {},
            run: version.testerJobs[0].run,
          }
        : null,
    };
  });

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
  userId: string,
  params: { versionId?: string; strategyId?: string },
): Promise<LoadedStrategy | null> {
  const version = await prisma.strategyVersion.findFirst({
    where: params.versionId
      ? { id: params.versionId, strategy: { userId } }
      : {
          strategyId: params.strategyId ?? "__none__",
          strategy: { userId },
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
  userId: string,
  strategyId: string,
): Promise<RunOption[]> {
  const rows = await prisma.backtestRun.findMany({
    where: { version: { strategyId, strategy: { userId } } },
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
  userId: string,
  strategyId: string,
  runIds: string[],
): Promise<ComparisonRun[]> {
  if (runIds.length === 0) return [];

  const rows = await prisma.backtestRun.findMany({
    where: {
      id: { in: runIds },
      version: { strategyId, strategy: { userId } },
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


