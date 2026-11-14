/**
 * Datos de mercado para la mesa quant.
 *
 * Crypto: Binance, Coinbase y Kraken (klines públicas, sin clave).
 * Bolsa/índices/ETF: Yahoo Finance (chart público, sin clave).
 *
 * Aquí no se inventa nada: si el proveedor falla, el activo se marca como no
 * disponible y la UI lo dice. Los indicadores se calculan en el servidor para
 * que el modelo reciba cifras ya derivadas y no tenga que "adivinarlas".
 */

import { coinbaseProvider } from "@/lib/market/providers/coinbase";
import { krakenProvider } from "@/lib/market/providers/kraken";

export type MarketKind = "crypto" | "stocks";

export interface Candle {
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

export interface MarketAsset {
  symbol: string;
  display: string;
  market: MarketKind;
  price: number;
  changePct: number;
  high: number;
  low: number;
  volume: number;
  sparkline: number[];
  updatedAt: number;
  source: "binance" | "yahoo";
}

export interface Indicators {
  sma20: number | null;
  sma50: number | null;
  ema12: number | null;
  ema26: number | null;
  rsi14: number | null;
  macd: { line: number; signal: number; hist: number } | null;
  atr14: number | null;
  atrPct: number | null;
  bb: { upper: number; middle: number; lower: number; widthPct: number } | null;
  support: number;
  resistance: number;
  trendScore: number;
  trendLabel: "fuerte alcista" | "alcista" | "lateral" | "bajista" | "fuerte bajista";
  volatilityPct: number;
}

export interface MarketSnapshot extends MarketAsset {
  candles: Candle[];
  indicators: Indicators;
  period: { bars: number; high: number; low: number; interval: string };
}

export const DEFAULT_CRYPTO = [
  "BTCUSDT",
  "ETHUSDT",
  "SOLUSDT",
  "BNBUSDT",
  "XRPUSDT",
  "ADAUSDT",
  "DOGEUSDT",
  "AVAXUSDT",
];

export const DEFAULT_STOCKS = [
  "NVDA",
  "AAPL",
  "MSFT",
  "TSLA",
  "AMZN",
  "GOOGL",
  "META",
  "SPY",
  "QQQ",
  "AMD",
];

const CRYPTO_QUOTES = ["USDT", "USDC", "FDUSD", "BUSD", "BTC", "ETH", "BNB"];

export function normalizeCrypto(symbol: string): string {
  const normalized = symbol.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!normalized) return "";
  if (CRYPTO_QUOTES.some((quote) => normalized.endsWith(quote))) {
    // Evita "BTCBTC" o "ETHETH" cuando el símbolo ya es la base.
    if (normalized.length > 3) return normalized;
  }
  if (normalized.endsWith("USD")) return `${normalized.slice(0, -3)}USDT`;
  return `${normalized}USDT`;
}

export function cryptoDisplay(symbol: string): string {
  const normalized = normalizeCrypto(symbol);
  for (const quote of CRYPTO_QUOTES) {
    if (normalized.endsWith(quote) && normalized.length > quote.length) {
      return `${normalized.slice(0, -quote.length)}/${quote}`;
    }
  }
  return normalized;
}

export function isSafeSymbol(symbol: string): boolean {
  return /^[A-Z0-9.\-=^]{1,20}$/i.test(symbol.trim());
}

function asNumber(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

async function fetchBinanceCandles(symbol: string, limit = 168): Promise<Candle[]> {
  const binanceSymbol = normalizeCrypto(symbol);
  const url = `https://api.binance.com/api/v3/klines?symbol=${encodeURIComponent(
    binanceSymbol,
  )}&interval=1h&limit=${limit}`;
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(9000),
  });
  if (!response.ok) throw new Error(`Binance HTTP ${response.status}`);
  const rows = (await response.json()) as unknown;
  if (!Array.isArray(rows)) throw new Error("Binance devolvió un formato inesperado.");

  return rows
    .map((row): Candle | null => {
      if (!Array.isArray(row)) return null;
      const [t, o, h, l, c, v] = row;
      const candle: Candle = {
        t: asNumber(t),
        o: asNumber(o),
        h: asNumber(h),
        l: asNumber(l),
        c: asNumber(c),
        v: asNumber(v),
      };
      return candle.c > 0 ? candle : null;
    })
    .filter((candle): candle is Candle => candle !== null);
}

async function fetchCryptoCandles(symbol: string, limit = 168): Promise<Candle[]> {
  try {
    return await fetchBinanceCandles(symbol, limit);
  } catch {
    // Binance puede responder 451 desde el servidor: se prueban alternativas.
  }

  const failures: string[] = [];
  for (const provider of [coinbaseProvider, krakenProvider]) {
    try {
      const candles = await provider.fetch({
        symbol,
        market: "crypto",
        timeframe: "1h",
        bars: limit,
      });
      return candles.map((candle) => ({
        t: candle.time,
        o: candle.open,
        h: candle.high,
        l: candle.low,
        c: candle.close,
        v: candle.volume,
      }));
    } catch (error) {
      failures.push(
        `${provider.label}: ${
          error instanceof Error ? error.message : "error de red"
        }`,
      );
    }
  }

  throw new Error(`Sin datos de cripto (${failures.join("; ")}).`);
}

async function fetchYahooCandles(symbol: string, range = "1mo"): Promise<Candle[]> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    symbol,
  )}?interval=1h&range=${range}`;
  const response = await fetch(url, {
    cache: "no-store",
    headers: { "User-Agent": "Mozilla/5.0 (compatible; OryonOffice/1.0)" },
    signal: AbortSignal.timeout(9000),
  });
  if (!response.ok) throw new Error(`Yahoo HTTP ${response.status}`);

  const payload = (await response.json()) as {
    chart?: {
      result?: Array<{
        timestamp?: number[];
        indicators?: {
          quote?: Array<{
            open?: Array<number | null>;
            high?: Array<number | null>;
            low?: Array<number | null>;
            close?: Array<number | null>;
            volume?: Array<number | null>;
          }>;
        };
      }>;
    };
  };

  const result = payload.chart?.result?.[0];
  const timestamps = result?.timestamp ?? [];
  const quote = result?.indicators?.quote?.[0];
  if (!quote || timestamps.length === 0) return [];

  const candles: Candle[] = [];
  for (let index = 0; index < timestamps.length; index += 1) {
    const close = asNumber(quote.close?.[index]);
    const open = asNumber(quote.open?.[index]);
    const high = asNumber(quote.high?.[index]);
    const low = asNumber(quote.low?.[index]);
    if (close <= 0 || open <= 0 || high <= 0 || low <= 0) continue;
    candles.push({
      t: timestamps[index] * 1000,
      o: open,
      h: high,
      l: low,
      c: close,
      v: asNumber(quote.volume?.[index]),
    });
  }
  return candles;
}

export async function fetchCandles(symbol: string, market: MarketKind): Promise<Candle[]> {
  return market === "crypto"
    ? fetchCryptoCandles(symbol, 168)
    : fetchYahooCandles(symbol, "1mo");
}

function sma(values: number[], length: number): number | null {
  if (values.length < length) return null;
  const slice = values.slice(-length);
  return slice.reduce((sum, value) => sum + value, 0) / length;
}

function ema(values: number[], length: number): number | null {
  if (values.length < length) return null;
  const multiplier = 2 / (length + 1);
  let result = values.slice(0, length).reduce((sum, value) => sum + value, 0) / length;
  for (let index = length; index < values.length; index += 1) {
    result = (values[index] - result) * multiplier + result;
  }
  return result;
}

function rsi(values: number[], length = 14): number | null {
  if (values.length <= length) return null;
  let gains = 0;
  let losses = 0;
  for (let index = values.length - length; index < values.length; index += 1) {
    const change = values[index] - values[index - 1];
    if (change >= 0) gains += change;
    else losses -= change;
  }
  const avgGain = gains / length;
  const avgLoss = losses / length;
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

function macd(values: number[]): { line: number; signal: number; hist: number } | null {
  if (values.length < 35) return null;
  const lineSeries: number[] = [];
  for (let index = 26; index <= values.length; index += 1) {
    const slice = values.slice(0, index);
    const fast = ema(slice, 12);
    const slow = ema(slice, 26);
    if (fast !== null && slow !== null) lineSeries.push(fast - slow);
  }
  if (lineSeries.length < 9) return null;
  const line = lineSeries[lineSeries.length - 1];
  const signalSeries = ema(lineSeries, 9);
  if (signalSeries === null) return null;
  return { line, signal: signalSeries, hist: line - signalSeries };
}

function atr(candles: Candle[], length = 14): number | null {
  if (candles.length <= length) return null;
  const ranges: number[] = [];
  for (let index = candles.length - length; index < candles.length; index += 1) {
    const current = candles[index];
    const previous = candles[index - 1];
    const trueRange = Math.max(
      current.h - current.l,
      Math.abs(current.h - previous.c),
      Math.abs(current.l - previous.c),
    );
    ranges.push(trueRange);
  }
  return ranges.reduce((sum, value) => sum + value, 0) / length;
}

function stdev(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const variance =
    values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

export function computeIndicators(candles: Candle[]): Indicators {
  const closes = candles.map((candle) => candle.c);
  const last = closes[closes.length - 1] ?? 0;

  const sma20Value = sma(closes, 20);
  const sma50Value = sma(closes, 50);
  const ema12Value = ema(closes, 12);
  const ema26Value = ema(closes, 26);
  const rsi14 = rsi(closes, 14);
  const macdValue = macd(closes);
  const atr14 = atr(candles, 14);
  const bbMiddle = sma20Value;
  let bb: Indicators["bb"] = null;
  if (bbMiddle !== null && closes.length >= 20) {
    const deviation = stdev(closes.slice(-20));
    bb = {
      upper: bbMiddle + 2 * deviation,
      middle: bbMiddle,
      lower: bbMiddle - 2 * deviation,
      widthPct: bbMiddle > 0 ? ((4 * deviation) / bbMiddle) * 100 : 0,
    };
  }

  const window = candles.slice(-48);
  const support = window.length ? Math.min(...window.map((candle) => candle.l)) : 0;
  const resistance = window.length ? Math.max(...window.map((candle) => candle.h)) : 0;

  let trendScore = 0;
  if (sma20Value !== null) trendScore += last >= sma20Value ? 1 : -1;
  if (sma20Value !== null && sma50Value !== null) trendScore += sma20Value >= sma50Value ? 1 : -1;
  if (ema12Value !== null && ema26Value !== null) trendScore += ema12Value >= ema26Value ? 1 : -1;

  const trendLabel: Indicators["trendLabel"] =
    trendScore >= 3
      ? "fuerte alcista"
      : trendScore === 2
        ? "alcista"
        : trendScore <= -3
          ? "fuerte bajista"
          : trendScore === -2
            ? "bajista"
            : "lateral";

  const returns: number[] = [];
  for (let index = 1; index < closes.length; index += 1) {
    const previous = closes[index - 1];
    if (previous > 0) returns.push((closes[index] - previous) / previous);
  }

  return {
    sma20: sma20Value,
    sma50: sma50Value,
    ema12: ema12Value,
    ema26: ema26Value,
    rsi14,
    macd: macdValue,
    atr14,
    atrPct: atr14 !== null && last > 0 ? (atr14 / last) * 100 : null,
    bb,
    support,
    resistance,
    trendScore,
    trendLabel,
    volatilityPct: stdev(returns) * Math.sqrt(24) * 100,
  };
}

function toAsset(symbol: string, market: MarketKind, candles: Candle[]): MarketAsset {
  const closes = candles.map((candle) => candle.c);
  const price = closes[closes.length - 1] ?? 0;

  // Referencia de 24 horas reales, no 24 velas: en bolsa hay huecos de sesión.
  const lastTime = candles[candles.length - 1]?.t ?? Date.now();
  const targetTime = lastTime - 24 * 60 * 60 * 1000;
  let reference = closes[0] ?? price;
  for (const candle of candles) {
    if (candle.t <= targetTime) reference = candle.c;
    else break;
  }

  const changePct = reference > 0 ? ((price - reference) / reference) * 100 : 0;
  const window = candles.filter((candle) => candle.t >= targetTime);
  const last24 = window.length >= 2 ? window : candles.slice(-24);
  const high = last24.length ? Math.max(...last24.map((candle) => candle.h)) : price;
  const low = last24.length ? Math.min(...last24.map((candle) => candle.l)) : price;
  const volume = last24.reduce((sum, candle) => sum + candle.v, 0);

  return {
    symbol: market === "crypto" ? normalizeCrypto(symbol) : symbol.toUpperCase(),
    display: market === "crypto" ? cryptoDisplay(symbol) : symbol.toUpperCase(),
    market,
    price,
    changePct,
    high,
    low,
    volume,
    sparkline: closes.slice(-48),
    updatedAt: Date.now(),
    source: market === "crypto" ? "binance" : "yahoo",
  };
}

const assetCache = new Map<string, { asset: MarketAsset; expires: number }>();
const snapshotCache = new Map<string, { snapshot: MarketSnapshot; expires: number }>();
const ASSET_TTL = 15_000;
const SNAPSHOT_TTL = 20_000;

export interface MarketOverview {
  ok: true;
  market: MarketKind;
  assets: MarketAsset[];
  failures: Array<{ symbol: string; error: string }>;
  updatedAt: number;
  sources: string[];
}

export async function getMarketOverview(
  market: MarketKind,
  requestedSymbols?: string[],
): Promise<MarketOverview> {
  const defaults = market === "crypto" ? DEFAULT_CRYPTO : DEFAULT_STOCKS;
  const symbols = (requestedSymbols && requestedSymbols.length ? requestedSymbols : defaults)
    .map((symbol) => symbol.trim().toUpperCase())
    .filter(isSafeSymbol)
    .slice(0, 16);

  const now = Date.now();
  const failures: Array<{ symbol: string; error: string }> = [];
  const sources = new Set<string>();

  const results = await Promise.all(
    symbols.map(async (symbol) => {
      const key = `${market}:${symbol}`;
      const cached = assetCache.get(key);
      if (cached && cached.expires > now) {
        sources.add(cached.asset.source);
        return cached.asset;
      }
      try {
        const candles = await fetchCandles(symbol, market);
        if (candles.length < 5) throw new Error("Sin velas suficientes.");
        const asset = toAsset(symbol, market, candles);
        assetCache.set(key, { asset, expires: now + ASSET_TTL });
        sources.add(asset.source);
        return asset;
      } catch (error) {
        failures.push({
          symbol,
          error: error instanceof Error ? error.message : "Error desconocido.",
        });
        return null;
      }
    }),
  );

  return {
    ok: true,
    market,
    assets: results.filter((asset): asset is MarketAsset => asset !== null),
    failures,
    updatedAt: Date.now(),
    sources: [...sources],
  };
}

export async function getMarketSnapshot(
  symbol: string,
  market: MarketKind,
): Promise<MarketSnapshot> {
  const normalized = market === "crypto" ? normalizeCrypto(symbol) : symbol.toUpperCase();
  const key = `${market}:${normalized}`;
  const cached = snapshotCache.get(key);
  if (cached && cached.expires > Date.now()) return cached.snapshot;

  const candles = await fetchCandles(normalized, market);
  if (candles.length < 20) {
    throw new Error("El proveedor no devolvió suficientes velas para calcular indicadores.");
  }

  const asset = toAsset(normalized, market, candles);
  const snapshot: MarketSnapshot = {
    ...asset,
    candles: candles.slice(-120),
    indicators: computeIndicators(candles),
    period: {
      bars: candles.length,
      high: Math.max(...candles.map((candle) => candle.h)),
      low: Math.min(...candles.map((candle) => candle.l)),
      interval: "1h",
    },
  };

  snapshotCache.set(key, { snapshot, expires: Date.now() + SNAPSHOT_TTL });
  return snapshot;
}
