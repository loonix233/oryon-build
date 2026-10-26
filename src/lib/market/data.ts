import type { Candle } from "@/lib/market/types";
import { generateCandles } from "@/lib/market/synthetic";
import { binanceProvider } from "@/lib/market/providers/binance";
import { yahooProvider } from "@/lib/market/providers/yahoo";
import type { CandleRequest } from "@/lib/market/providers/types";

export type DataSource = "real" | "synthetic";

export interface LoadResult {
  candles: Candle[];
  source: DataSource;
  provider: string;
  warnings: string[];
}

const providers = [binanceProvider, yahooProvider];

/** Caché en memoria por instancia del servidor. Suficiente para el MVP. */
const cache = new Map<string, { at: number; candles: Candle[] }>();
const CACHE_TTL_MS = 5 * 60_000;
const CACHE_MAX_ENTRIES = 60;

function readCache(key: string): Candle[] | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.at > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return entry.candles;
}

function writeCache(key: string, candles: Candle[]): void {
  if (cache.size >= CACHE_MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, { at: Date.now(), candles });
}

function synthetic(request: CandleRequest): Candle[] {
  return generateCandles({
    symbol: request.symbol,
    market: request.market,
    timeframe: request.timeframe,
    bars: request.bars,
  });
}

/**
 * Resuelve velas para una petición de backtest.
 *
 * Orden: datos reales → caché → generador sintético. Nunca lanza: si el
 * proveedor falla, devuelve datos sintéticos y un aviso explícito para que la
 * interfaz no muestre números reales sin decirlo.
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
    };
  }

  const provider = providers.find((item) => item.supports(request.market));

  if (!provider) {
    return {
      candles: synthetic(request),
      source: "synthetic",
      provider: "generador local",
      warnings: [
        `No hay proveedor de datos para el mercado "${request.market}".`,
      ],
    };
  }

  const key = [
    provider.id,
    request.symbol.toUpperCase(),
    request.timeframe,
    request.bars,
  ].join(":");

  const cached = options.bypassCache ? null : readCache(key);
  if (cached) {
    return {
      candles: cached,
      source: "real",
      provider: provider.label,
      warnings: [],
    };
  }

  try {
    const candles = await provider.fetch(request);

    if (candles.length < 30) {
      throw new Error(
        `solo ${candles.length} velas disponibles para ${request.symbol} ${request.timeframe}`,
      );
    }

    writeCache(key, candles);

    return {
      candles,
      source: "real",
      provider: provider.label,
      warnings: [],
    };
  } catch (error) {
    const reason =
      error instanceof Error ? error.message : "error desconocido del proveedor";

    return {
      candles: synthetic(request),
      source: "synthetic",
      provider: "generador local",
      warnings: [
        `No se pudieron cargar datos reales (${reason}). Se muestran datos sintéticos.`,
      ],
    };
  }
}
