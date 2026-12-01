import type { BacktestMetrics, EquityPoint } from "@/lib/backtest/types";
import { prisma } from "@/lib/db";
import { ensurePublicLibrarySchema } from "@/lib/library/schema";
import { groupLabel } from "@/lib/strategy/describe";
import { validateStrategy, type Strategy } from "@/lib/strategy/schema";

export type LibrarySort =
  | "ranking"
  | "recent"
  | "return"
  | "drawdown"
  | "clones";

export interface LibraryAuthor {
  id: string;
  name: string;
  bio: string;
}

export interface PublicStrategyMetrics {
  netProfitPct: number;
  maxDrawdownPct: number;
  totalTrades: number;
  winRatePct: number;
  sharpe: number | null;
  hasMetrics: boolean;
}

export interface PublicStrategySummary {
  id: string;
  title: string;
  summary: string;
  tags: string[];
  market: string;
  symbol: string;
  timeframe: string;
  direction: string;
  author: LibraryAuthor;
  version: number;
  publishedAt: string;
  clones: number;
  rank: number;
  score: number;
  metrics: PublicStrategyMetrics;
  strategy: Strategy;
}

export interface PublicStrategyDetail extends PublicStrategySummary {
  entryLong: string;
  entryShort: string;
  exitLong: string;
  exitShort: string;
  equityCurve: EquityPoint[];
  runAt: string | null;
  dataSource: string;
  provider: string;
  bars: number;
}

export interface PublicProfile {
  id: string;
  name: string;
  bio: string;
  createdAt: string;
  strategies: PublicStrategySummary[];
  stats: {
    published: number;
    clones: number;
    bestRank: number | null;
    bestScore: number | null;
    averageReturnPct: number | null;
    averageDrawdownPct: number | null;
  };
}

const MAX_TAGS = 12;
const MAX_LIBRARY_ROWS = 500;

/**
 * La app de escritorio no tiene las estrategias públicas de otros usuarios en
 * su SQLite: las lee del catálogo de la web. En la web este bloque no se usa.
 */
const DESKTOP_APP = process.env.ORYON_DESKTOP_AUTOLOGIN === "true";

/**
 * Última base que respondió. Evita repetir los timeouts de la base bloqueada
 * sin usar `Date.now()`, que Next.js rechaza durante el prerenderizado.
 */
let preferredBase: string | null = null;

function remoteBases(): string[] {
  const values = [
    process.env.ORYON_WEB_URL?.trim(),
    "https://oryonai.es",
    process.env.ORYON_APP_URL?.trim(),
    // Último recurso si el dominio no responde desde esta red.
    "https://oryon-six.vercel.app",
  ].filter(
    (value): value is string =>
      typeof value === "string" &&
      value.length > 0 &&
      // Nunca llamarse a sí misma: en la app ORYON_APP_URL es el servidor local.
      !/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/i.test(value),
  );

  return [
    ...new Set(values.map((value) => value.replace(/\/+$/, ""))),
  ];
}

async function fetchRemoteJson<T>(
  path: string,
  params: URLSearchParams,
): Promise<T | null> {
  if (!DESKTOP_APP) return null;

  const bases = remoteBases();
  const preferred = preferredBase;
  const ordered =
    preferred && bases.includes(preferred)
      ? [preferred, ...bases.filter((base) => base !== preferred)]
      : bases;
  const query = params.toString();

  for (const base of ordered) {
    try {
      const response = await fetch(`${base}${path}${query ? `?${query}` : ""}`, {
        cache: "no-store",
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(6_000),
      });
      if (!response.ok) continue;
      preferredBase = base;
      return (await response.json()) as T;
    } catch {
      continue;
    }
  }

  preferredBase = null;
  return null;
}

function cleanTag(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}+#.-]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);
}

export function parseTagsInput(input: unknown): string[] {
  const raw = Array.isArray(input)
    ? input.filter((item): item is string => typeof item === "string")
    : typeof input === "string"
      ? input.split(",")
      : [];
  const tags: string[] = [];
  for (const item of raw) {
    const tag = cleanTag(item);
    if (tag && !tags.includes(tag)) tags.push(tag);
    if (tags.length >= 8) break;
  }
  return tags;
}

/**
 * Etiquetas automáticas a partir de la definición. Se combinan con las que
 * escriba el autor; así el catálogo es útil aunque nadie etiquete a mano.
 */
export function derivedTags(strategy: Strategy): string[] {
  const tags = new Set<string>();
  tags.add(strategy.market === "crypto" ? "cripto" : "forex");
  tags.add(strategy.timeframe);
  tags.add(
    strategy.direction === "both"
      ? "ambos"
      : strategy.direction === "long"
        ? "largo"
        : "corto",
  );

  const kinds = new Set<string>(
    strategy.indicators.map((indicator) => indicator.kind),
  );
  const hasAny = (values: string[]) => values.some((value) => kinds.has(value));

  if (
    hasAny([
      "sma",
      "ema",
      "wma",
      "smma",
      "hma",
      "dema",
      "tema",
      "vwma",
      "kama",
      "supertrend",
      "supertrendDirection",
      "ichimokuTenkan",
      "ichimokuKijun",
      "ichimokuSpanA",
      "ichimokuSpanB",
    ])
  ) {
    tags.add("tendencia");
  }
  if (
    hasAny([
      "rsi",
      "stochK",
      "stochD",
      "stochRsiK",
      "stochRsiD",
      "williamsR",
      "cci",
      "roc",
      "momentum",
      "trix",
      "dpo",
      "cmo",
      "rvi",
      "ultimate",
    ])
  ) {
    tags.add("oscilador");
  }
  if (
    hasAny([
      "bollingerUpper",
      "bollingerMiddle",
      "bollingerLower",
      "bollingerPercentB",
      "bollingerBandwidth",
      "keltnerUpper",
      "keltnerMiddle",
      "keltnerLower",
      "donchianUpper",
      "donchianMiddle",
      "donchianLower",
      "natr",
      "stddev",
      "variance",
      "trueRange",
    ])
  ) {
    tags.add("volatilidad");
  }
  if (
    hasAny([
      "obv",
      "mfi",
      "adLine",
      "cmf",
      "vwap",
      "volumeSma",
      "forceIndex",
      "easeOfMovement",
      "awesomeOscillator",
    ])
  ) {
    tags.add("volumen");
  }
  if (
    strategy.entry.long?.conditions.some((node) => "pattern" in node) ||
    strategy.entry.short?.conditions.some((node) => "pattern" in node)
  ) {
    tags.add("patrones");
  }
  if (strategy.risk.stopLossMode !== "none") tags.add("stop");
  if (strategy.risk.takeProfitMode !== "none") tags.add("objetivo");

  return [...tags].slice(0, MAX_TAGS);
}

export function mergeTags(
  stored: string | null | undefined,
  strategy: Strategy,
  custom: string[] = [],
): string[] {
  const tags: string[] = [];
  for (const value of [...custom, ...(stored ?? "").split(","), ...derivedTags(strategy)]) {
    const tag = cleanTag(value);
    if (tag && !tags.includes(tag)) tags.push(tag);
    if (tags.length >= MAX_TAGS) break;
  }
  return tags;
}

/**
 * Orden de la biblioteca: retorno ajustado por drawdown, penalizando muestras
 * pequeñas. Es una forma transparente de ordenar, no una recomendación.
 */
export function strategyScore(metrics: {
  netProfitPct: number;
  maxDrawdownPct: number;
  totalTrades: number;
  sharpe: number | null;
}): number {
  if (!Number.isFinite(metrics.netProfitPct) || metrics.totalTrades <= 0) {
    return 0;
  }
  const sampleFactor = Math.min(1, Math.sqrt(metrics.totalTrades / 30));
  const drawdown = Math.max(1, Math.abs(metrics.maxDrawdownPct));
  const sharpe = metrics.sharpe ?? 0;
  return Number(
    ((metrics.netProfitPct / drawdown) * sampleFactor + sharpe * 0.5).toFixed(4),
  );
}

function parseEquityCurve(raw: unknown): EquityPoint[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const point = item as Record<string, unknown>;
    if (
      typeof point.time !== "number" ||
      typeof point.equity !== "number" ||
      typeof point.drawdownPct !== "number" ||
      !Number.isFinite(point.equity)
    ) {
      return [];
    }
    return [
      {
        time: point.time,
        equity: point.equity,
        drawdownPct: point.drawdownPct,
      },
    ];
  });
}

function metricsFrom(
  stored: {
    netProfitPct: number;
    maxDrawdownPct: number;
    totalTrades: number;
    winRatePct: number;
    sharpe: number | null;
  },
  run: {
    netProfitPct: number;
    maxDrawdownPct: number;
    totalTrades: number;
    winRatePct: number;
    metrics: unknown;
  } | null,
): PublicStrategyMetrics {
  const runMetrics = run
    ? (run.metrics as Partial<BacktestMetrics> | null)
    : null;
  const hasMetrics = Boolean(run) || stored.totalTrades > 0;
  return {
    netProfitPct:
      stored.totalTrades > 0 ? stored.netProfitPct : (run?.netProfitPct ?? 0),
    maxDrawdownPct:
      stored.totalTrades > 0
        ? stored.maxDrawdownPct
        : (run?.maxDrawdownPct ?? 0),
    totalTrades:
      stored.totalTrades > 0 ? stored.totalTrades : (run?.totalTrades ?? 0),
    winRatePct:
      stored.totalTrades > 0 ? stored.winRatePct : (run?.winRatePct ?? 0),
    sharpe:
      stored.sharpe ??
      (typeof runMetrics?.sharpe === "number" ? runMetrics.sharpe : null),
    hasMetrics,
  };
}

type ShareRow = Awaited<ReturnType<typeof loadPublicShares>>[number];

function loadPublicShares(authorId?: string) {
  return prisma.strategyShare.findMany({
    where: {
      isPublic: true,
      ...(authorId ? { version: { strategy: { userId: authorId } } } : {}),
    },
    orderBy: { publishedAt: "desc" },
    take: MAX_LIBRARY_ROWS,
    include: {
      version: {
        select: {
          version: true,
          definition: true,
          strategy: {
            select: {
              id: true,
              name: true,
              description: true,
              user: { select: { id: true, name: true, bio: true } },
            },
          },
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
        },
      },
    },
  });
}

function toSummary(row: ShareRow): PublicStrategySummary | null {
  const validation = validateStrategy(row.version.definition);
  if (!validation.ok) return null;
  const strategy = validation.strategy;
  const metrics = metricsFrom(row, row.version.runs[0] ?? null);
  const tags = mergeTags(row.tags, strategy);

  return {
    id: row.id,
    title: row.title.trim() || strategy.name,
    summary: row.summary.trim() || strategy.description,
    tags,
    market: strategy.market,
    symbol: strategy.symbol,
    timeframe: strategy.timeframe,
    direction: strategy.direction,
    author: {
      id: row.version.strategy.user.id,
      name: row.version.strategy.user.name || "Autor de Oryon",
      bio: row.version.strategy.user.bio,
    },
    version: row.version.version,
    publishedAt: (row.publishedAt ?? row.createdAt).toISOString(),
    clones: row.clones,
    rank: 0,
    score: strategyScore(metrics),
    metrics,
    strategy,
  };
}

function sortSummaries(
  items: PublicStrategySummary[],
  sort: LibrarySort,
): PublicStrategySummary[] {
  const copy = [...items];
  if (sort === "recent") {
    return copy.sort(
      (left, right) =>
        new Date(right.publishedAt).getTime() -
        new Date(left.publishedAt).getTime(),
    );
  }
  if (sort === "return") {
    return copy.sort(
      (left, right) => right.metrics.netProfitPct - left.metrics.netProfitPct,
    );
  }
  if (sort === "drawdown") {
    return copy.sort(
      (left, right) => left.metrics.maxDrawdownPct - right.metrics.maxDrawdownPct,
    );
  }
  if (sort === "clones") {
    return copy.sort((left, right) => right.clones - left.clones);
  }
  return copy.sort((left, right) => {
    if (left.metrics.hasMetrics !== right.metrics.hasMetrics) {
      return left.metrics.hasMetrics ? -1 : 1;
    }
    return right.score - left.score;
  });
}

export async function listPublicStrategies(options: {
  market?: string;
  timeframe?: string;
  tag?: string;
  query?: string;
  sort?: LibrarySort;
  authorId?: string;
  limit?: number;
} = {}): Promise<PublicStrategySummary[]> {
  if (DESKTOP_APP) {
    const params = new URLSearchParams();
    if (options.query) params.set("q", options.query);
    if (options.market) params.set("market", options.market);
    if (options.timeframe) params.set("timeframe", options.timeframe);
    if (options.tag) params.set("tag", options.tag);
    if (options.authorId) params.set("authorId", options.authorId);
    if (options.sort) params.set("sort", options.sort);
    params.set("limit", String(options.limit ?? 60));

    const remote = await fetchRemoteJson<{
      ok?: boolean;
      strategies?: PublicStrategySummary[];
    }>("/api/library", params);

    if (remote?.ok && Array.isArray(remote.strategies)) {
      return remote.strategies;
    }
  }

  await ensurePublicLibrarySchema();
  const rows = await loadPublicShares(options.authorId);
  const summaries = rows
    .map(toSummary)
    .filter((item): item is PublicStrategySummary => item !== null);

  // Ranking global antes de filtrar: así el puesto no cambia al buscar.
  const ranked = sortSummaries(summaries, "ranking");
  ranked.forEach((item, index) => {
    item.rank = index + 1;
  });

  const query = (options.query ?? "").trim().toLowerCase();
  const tag = cleanTag(options.tag ?? "");
  const filtered = summaries.filter((item) => {
    if (options.market && item.market !== options.market) return false;
    if (options.timeframe && item.timeframe !== options.timeframe) return false;
    if (tag && !item.tags.includes(tag)) return false;
    if (!query) return true;
    return (
      item.title.toLowerCase().includes(query) ||
      item.summary.toLowerCase().includes(query) ||
      item.author.name.toLowerCase().includes(query) ||
      item.tags.some((value) => value.includes(query))
    );
  });

  return sortSummaries(filtered, options.sort ?? "ranking").slice(
    0,
    Math.min(options.limit ?? 60, 200),
  );
}

export async function getPublicStrategy(
  id: string,
): Promise<PublicStrategyDetail | null> {
  if (DESKTOP_APP) {
    const remote = await fetchRemoteJson<{
      ok?: boolean;
      strategy?: PublicStrategyDetail;
    }>(`/api/library/${encodeURIComponent(id)}`, new URLSearchParams());

    if (remote?.ok && remote.strategy) {
      return remote.strategy;
    }
  }

  await ensurePublicLibrarySchema();
  const row = await prisma.strategyShare.findFirst({
    where: { id, isPublic: true },
    include: {
      version: {
        select: {
          version: true,
          definition: true,
          strategy: {
            select: {
              id: true,
              name: true,
              description: true,
              user: { select: { id: true, name: true, bio: true } },
            },
          },
          runs: {
            orderBy: { startedAt: "desc" },
            take: 1,
            select: {
              netProfitPct: true,
              maxDrawdownPct: true,
              totalTrades: true,
              winRatePct: true,
              metrics: true,
              equityCurve: true,
              startedAt: true,
              dataSource: true,
              provider: true,
              bars: true,
            },
          },
        },
      },
    },
  });
  if (!row) return null;

  const validation = validateStrategy(row.version.definition);
  if (!validation.ok) return null;
  const strategy = validation.strategy;
  const metrics = metricsFrom(row, row.version.runs[0] ?? null);
  const tags = mergeTags(row.tags, strategy);
  const run = row.version.runs[0] ?? null;
  const ranked = await listPublicStrategies({ sort: "ranking", limit: 500 });
  const rank = ranked.find((item) => item.id === row.id)?.rank ?? 0;

  return {
    id: row.id,
    title: row.title.trim() || strategy.name,
    summary: row.summary.trim() || strategy.description,
    tags,
    market: strategy.market,
    symbol: strategy.symbol,
    timeframe: strategy.timeframe,
    direction: strategy.direction,
    author: {
      id: row.version.strategy.user.id,
      name: row.version.strategy.user.name || "Autor de Oryon",
      bio: row.version.strategy.user.bio,
    },
    version: row.version.version,
    publishedAt: (row.publishedAt ?? row.createdAt).toISOString(),
    clones: row.clones,
    rank,
    score: strategyScore(metrics),
    metrics,
    strategy,
    entryLong: groupLabel(strategy.entry.long, strategy.indicators),
    entryShort: groupLabel(strategy.entry.short, strategy.indicators),
    exitLong: groupLabel(strategy.exit.long, strategy.indicators),
    exitShort: groupLabel(strategy.exit.short, strategy.indicators),
    equityCurve: parseEquityCurve(run?.equityCurve),
    runAt: run?.startedAt.toISOString() ?? null,
    dataSource: run?.dataSource ?? "",
    provider: run?.provider ?? "",
    bars: run?.bars ?? 0,
  };
}

export async function getPublicProfile(
  userId: string,
): Promise<PublicProfile | null> {
  await ensurePublicLibrarySchema();
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, bio: true, createdAt: true },
  });
  if (!user) return null;

  // Ranking global: se calcula sobre todas las estrategias públicas y luego
  // se filtra el autor, para que el puesto signifique lo mismo en todo el sitio.
  const all = await listPublicStrategies({ sort: "ranking", limit: 200 });
  const strategies = all.filter((strategy) => strategy.author.id === userId);
  const best = strategies[0] ?? null;
  const withMetrics = strategies.filter(
    (strategy) => strategy.metrics.hasMetrics,
  );
  const average = (values: number[]): number | null =>
    values.length > 0
      ? values.reduce((sum, value) => sum + value, 0) / values.length
      : null;

  return {
    id: user.id,
    name: user.name || "Autor de Oryon",
    bio: user.bio,
    createdAt: user.createdAt.toISOString(),
    strategies,
    stats: {
      published: strategies.length,
      clones: strategies.reduce((sum, strategy) => sum + strategy.clones, 0),
      bestRank: best?.rank ?? null,
      bestScore: best?.score ?? null,
      averageReturnPct: average(
        withMetrics.map((strategy) => strategy.metrics.netProfitPct),
      ),
      averageDrawdownPct: average(
        withMetrics.map((strategy) => strategy.metrics.maxDrawdownPct),
      ),
    },
  };
}
