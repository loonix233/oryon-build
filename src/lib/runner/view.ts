import type { Prisma } from "@prisma/client";
import { toNumber } from "@/lib/money";

export interface RunnerConfigView {
  enabled: boolean;
  versionId: string;
  strategyName: string;
  symbols: string[];
  riskPct: number;
  maxDailyLossPct: number;
  updatedAt: string | null;
}

export interface RunnerStatusView {
  online: boolean;
  lastSeenAt: string | null;
  host: string;
  account: string;
  equity: number;
  running: Array<{
    symbol: string;
    status: string;
    lastTickAt: string;
    openOrders: number;
    closedPnl: number;
    lastError: string;
  }>;
  lastError: string;
}

export interface RunnerStrategyView {
  versionId: string;
  strategyName: string;
  version: number;
  symbol: string;
  timeframe: string;
}

/** Un PC se considera conectado si dio señales en el último minuto. */
const ONLINE_WINDOW_MS = 60_000;

function parseSymbols(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

function parseRunning(raw: string): RunnerStatusView["running"] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as RunnerStatusView["running"]) : [];
  } catch {
    return [];
  }
}

export function runnerViews(input: {
  bot: {
    enabled: boolean;
    versionId: string;
    strategyName: string;
    symbols: string;
    riskPct: number;
    maxDailyLossPct: number;
    updatedAt: Date;
  } | null;
  info: {
    lastSeenAt: Date | null;
    host: string;
    account: string;
    equity: Prisma.Decimal | number;
    running: string;
    lastError: string;
  } | null;
  strategies: Array<{
    versionId: string;
    strategyName: string;
    version: number;
    definition: unknown;
  }>;
}): {
  config: RunnerConfigView;
  status: RunnerStatusView;
  strategies: RunnerStrategyView[];
} {
  const online =
    !!input.info?.lastSeenAt &&
    Date.now() - input.info.lastSeenAt.getTime() < ONLINE_WINDOW_MS;

  const strategies = input.strategies.map((strategy) => {
    const definition = strategy.definition as {
      symbol?: unknown;
      timeframe?: unknown;
    } | null;
    return {
      versionId: strategy.versionId,
      strategyName: strategy.strategyName,
      version: strategy.version,
      symbol: typeof definition?.symbol === "string" ? definition.symbol : "",
      timeframe:
        typeof definition?.timeframe === "string" ? definition.timeframe : "",
    };
  });

  return {
    config: {
      enabled: input.bot?.enabled ?? false,
      versionId: input.bot?.versionId ?? "",
      strategyName: input.bot?.strategyName ?? "",
      symbols: parseSymbols(input.bot?.symbols ?? "[]"),
      riskPct: input.bot?.riskPct ?? 3,
      maxDailyLossPct: input.bot?.maxDailyLossPct ?? 3,
      updatedAt: input.bot?.updatedAt?.toISOString() ?? null,
    },
    status: {
      online,
      lastSeenAt: input.info?.lastSeenAt?.toISOString() ?? null,
      host: input.info?.host ?? "",
      account: input.info?.account ?? "",
      equity: input.info ? toNumber(input.info.equity) : 0,
      running: parseRunning(input.info?.running ?? "[]"),
      lastError: input.info?.lastError ?? "",
    },
    strategies,
  };
}
