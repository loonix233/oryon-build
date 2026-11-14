import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { Candle, Timeframe } from "@/lib/market/types";
import { generateCandles } from "@/lib/market/synthetic";
import { binanceProvider } from "@/lib/market/providers/binance";
import { coinbaseProvider } from "@/lib/market/providers/coinbase";
import { krakenProvider } from "@/lib/market/providers/kraken";
import { yahooProvider } from "@/lib/market/providers/yahoo";
import type { CandleRequest } from "@/lib/market/providers/types";
import { logError } from "@/lib/observability/logger";

export type DataSource = "real" | "synthetic";

export interface LoadResult {
  candles: Candle[];
  source: DataSource;
  provider: string;
  warnings: string[];
  /** Fila de `Dataset` con las velas exactas, si se pudo persistir. */
  datasetId: string | null;
}

const providers = [
  binanceProvider,
  coinbaseProvider,
  krakenProvider,
  yahooProvider,
];

const PROVIDER_LABELS = new Map(
  providers.map((provider) => [provider.id, provider.label]),
);

/** Caché en memoria por instancia: evita incluso la consulta SQLite. */
const cache = new Map<
  string,
  {
    at: number;
    candles: Candle[];
    datasetId: string | null;
    provider: string;
  }
>();
const CACHE_MAX_ENTRIES = 60;

/**
 * TTL de la caché persistente. Las temporalidades cortas caducan antes para
 * que el motor en vivo no opere con una vela vieja.
 */
const PERSISTENT_TTL_MS: Record<Timeframe, number> = {
  "1m": 2 * 60_000,
  "5m": 2 * 60_000,
  "15m": 5 * 60_000,
  "1h": 5 * 60_000,
  "4h": 30 * 60_000,
  "1d": 60 * 60_000,
};

function readMemory(
  key: string,
  timeframe: Timeframe,
): {
  candles: Candle[];
  datasetId: string | null;
  provider: string;
} | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.at > PERSISTENT_TTL_MS[timeframe]) {
    cache.delete(key);
    return null;
  }
  return {
    candles: entry.candles,
    datasetId: entry.datasetId,
    provider: entry.provider,
  };
}

function writeMemory(
  key: string,
  candles: Candle[],
  datasetId: string | null,
  provider: string,
): void {
  if (cache.size >= CACHE_MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, { at: Date.now(), candles, datasetId, provider });
}

function isCandleArray(value: unknown): value is Candle[] {
  if (!Array.isArray(value) || value.length === 0) return false;

  return value.every((item) => {
    if (!item || typeof item !== "object") return false;
    const candle = item as Partial<Candle>;
    return (
      typeof candle.time === "number" &&
      Number.isFinite(candle.time) &&
      typeof candle.open === "number" &&
      Number.isFinite(candle.open) &&
      typeof candle.high === "number" &&
      Number.isFinite(candle.high) &&
      typeof candle.low === "number" &&
      Number.isFinite(candle.low) &&
      typeof candle.close === "number" &&
      Number.isFinite(candle.close) &&
      typeof candle.volume === "number" &&
      Number.isFinite(candle.volume)
    );
  });
}

function synthetic(request: CandleRequest): Candle[] {
  return generateCandles({
    symbol: request.symbol,
    market: request.market,
    timeframe: request.timeframe,
    bars: request.bars,
  });
}

async function readPersistent(
  key: string,
  timeframe: Timeframe,
): Promise<{
  candles: Candle[];
  datasetId: string;
  provider: string;
} | null> {
  try {
    const row = await prisma.dataset.findUnique({
      where: { key },
      select: { id: true, candles: true, updatedAt: true, provider: true },
    });
    if (!row?.candles) return null;

    const age = Date.now() - row.updatedAt.getTime();
    if (age > PERSISTENT_TTL_MS[timeframe]) return null;

    if (!isCandleArray(row.candles)) return null;

    return {
      candles: row.candles,
      datasetId: row.id,
      provider: row.provider,
    };
  } catch (error) {
    logError("market/cache-read", error);
    return null;
  }
}

async function writePersistent(
  key: string,
  request: CandleRequest,
  providerId: string,
  candles: Candle[],
): Promise<string | null> {
  const first = candles[0];
  const last = candles[candles.length - 1];
  if (!first || !last) return null;

  try {
    const row = await prisma.dataset.upsert({
      where: { key },
      create: {
        key,
        symbol: request.symbol.toUpperCase(),
        market: request.market,
        timeframe: request.timeframe,
        provider: providerId,
        from: new Date(first.time),
        to: new Date(last.time),
        bars: candles.length,
        candles: candles as unknown as Prisma.InputJsonValue,
      },
      update: {
        symbol: request.symbol.toUpperCase(),
        market: request.market,
        timeframe: request.timeframe,
        provider: providerId,
        from: new Date(first.time),
        to: new Date(last.time),
        bars: candles.length,
        candles: candles as unknown as Prisma.InputJsonValue,
      },
      select: { id: true },
    });

    return row.id;
  } catch (error) {
    logError("market/cache-write", error);
    return null;
  }
}

/**
 * Resuelve velas para una petición de backtest.
 *
 * Orden: caché en memoria → caché persistente en `Dataset` → proveedores
 * reales (Binance, Coinbase, Kraken o Yahoo según el mercado) → generador
 * sintético. Nunca lanza: si todos los proveedores fallan, devuelve datos
 * sintéticos y un aviso explícito para que la interfaz no muestre números
 * reales sin decirlo.
 */
export async function loadCandles(
  request: CandleRequest,
  preferred: DataSource,
  options: { bypassCache?: boolean } = {},
): Promise<LoadResult> {
  if (preferred === "synthetic") {
    return {
      candles: synthetic(request),
      source: "synthetic",
      provider: "generador local",
      warnings: [],
      datasetId: null,
    };
  }

  const candidates = providers.filter((item) => item.supports(request.market));

  if (candidates.length === 0) {
    return {
      candles: synthetic(request),
      source: "synthetic",
      provider: "generador local",
      warnings: [
        `No hay proveedor de datos para el mercado "${request.market}".`,
      ],
      datasetId: null,
    };
  }

  const primary = candidates[0];
  const key = [
    primary.id,
    request.symbol.toUpperCase(),
    request.timeframe,
    request.bars,
  ].join(":");

  if (!options.bypassCache) {
    const memory = readMemory(key, request.timeframe);
    if (memory) {
      return {
        candles: memory.candles,
        source: "real",
        provider: memory.provider,
        warnings: [],
        datasetId: memory.datasetId,
      };
    }

    const persisted = await readPersistent(key, request.timeframe);
    if (persisted) {
      const providerLabel =
        PROVIDER_LABELS.get(persisted.provider) ?? persisted.provider;
      writeMemory(
        key,
        persisted.candles,
        persisted.datasetId,
        providerLabel,
      );
      return {
        candles: persisted.candles,
        source: "real",
        provider: providerLabel,
        warnings: [],
        datasetId: persisted.datasetId,
      };
    }
  }

  const errors: string[] = [];

  for (const candidate of candidates) {
    try {
      const candles = await candidate.fetch(request);

      if (candles.length < 30) {
        throw new Error(
          `solo ${candles.length} velas disponibles para ${request.symbol} ${request.timeframe}`,
        );
      }

      const datasetId = await writePersistent(
        key,
        request,
        candidate.id,
        candles,
      );
      writeMemory(key, candles, datasetId, candidate.label);

      return {
        candles,
        source: "real",
        provider: candidate.label,
        warnings: [],
        datasetId,
      };
    } catch (error) {
      const reason =
        error instanceof Error
          ? error.message
          : "error desconocido del proveedor";
      errors.push(`${candidate.label}: ${reason}`);
    }
  }

  return {
    candles: synthetic(request),
    source: "synthetic",
    provider: "generador local",
    warnings: [
      `No se pudieron cargar datos reales (${errors.join("; ")}). Se muestran datos sintéticos.`,
    ],
    datasetId: null,
  };
}
