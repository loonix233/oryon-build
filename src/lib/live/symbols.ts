/**
 * Relación entre el símbolo de la estrategia (Yahoo/Binance) y el símbolo que
 * usa el bróker en MetaTrader 5.
 *
 * El bróker suele añadir sufijos a la misma divisa: `EURUSD.a`, `EURUSDm`,
 * `XAUUSD_pro`. Oryon evalúa las señales con un símbolo que entiende el
 * proveedor de datos y envía la orden al símbolo exacto del bróker.
 */
import type { Market } from "@/lib/market/types";

export function normalizeSymbol(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function symbolMatchesStrategy(
  strategySymbol: string,
  brokerSymbol: string,
): boolean {
  const strategy = normalizeSymbol(strategySymbol);
  const broker = normalizeSymbol(brokerSymbol);
  if (!strategy || !broker) return false;
  return strategy.startsWith(broker) || broker.startsWith(strategy);
}

/** Símbolos que se piden a Binance. El resto se piden a Yahoo Finance. */
const CRYPTO_DATA = new Set([
  "BTCUSDT",
  "ETHUSDT",
  "SOLUSDT",
  "BNBUSDT",
  "XRPUSDT",
  "ADAUSDT",
  "DOGEUSDT",
  "AVAXUSDT",
  "LINKUSDT",
  "DOTUSDT",
  "LTCUSDT",
  "BCHUSDT",
]);

export interface MarketChoice {
  /** Símbolo que usan los datos (Yahoo/Binance). */
  data: string;
  label: string;
  group: string;
}

/**
 * Mercados que el piloto ofrece de serie. No es una lista cerrada: si el
 * bróker ofrece la variante (con sufijo), se empareja por prefijo.
 */
export const MARKET_UNIVERSE: MarketChoice[] = [
  { data: "EURUSD", label: "Euro / dólar", group: "Divisas" },
  { data: "GBPUSD", label: "Libra / dólar", group: "Divisas" },
  { data: "USDJPY", label: "Dólar / yen", group: "Divisas" },
  { data: "AUDUSD", label: "Dólar australiano / dólar", group: "Divisas" },
  { data: "USDCAD", label: "Dólar / dólar canadiense", group: "Divisas" },
  { data: "USDCHF", label: "Dólar / franco suizo", group: "Divisas" },
  { data: "NZDUSD", label: "Dólar neozelandés / dólar", group: "Divisas" },
  { data: "EURGBP", label: "Euro / libra", group: "Divisas" },
  { data: "EURJPY", label: "Euro / yen", group: "Divisas" },
  { data: "GBPJPY", label: "Libra / yen", group: "Divisas" },
  { data: "AUDJPY", label: "Dólar australiano / yen", group: "Divisas" },
  { data: "EURCHF", label: "Euro / franco suizo", group: "Divisas" },
  { data: "XAUUSD", label: "Oro / dólar", group: "Metales" },
  { data: "XAGUSD", label: "Plata / dólar", group: "Metales" },
  { data: "NAS100", label: "Nasdaq 100", group: "Índices" },
  { data: "GER40", label: "DAX 40", group: "Índices" },
  { data: "US30", label: "Dow Jones 30", group: "Índices" },
  { data: "SPX500", label: "S&P 500", group: "Índices" },
  { data: "BTCUSDT", label: "Bitcoin", group: "Cripto" },
  { data: "ETHUSDT", label: "Ethereum", group: "Cripto" },
  { data: "SOLUSDT", label: "Solana", group: "Cripto" },
  { data: "XRPUSDT", label: "XRP", group: "Cripto" },
  { data: "DOGEUSDT", label: "Dogecoin", group: "Cripto" },
  { data: "LTCUSDT", label: "Litecoin", group: "Cripto" },
  { data: "BCHUSDT", label: "Bitcoin Cash", group: "Cripto" },
  { data: "BNBUSDT", label: "BNB", group: "Cripto" },
];

/**
 * Convierte el símbolo del bróker en el símbolo que entiende el proveedor de
 * datos. `XAUUSD.a` → `XAUUSD`, `BTCUSD` → `BTCUSDT`.
 */
export function dataSymbolFor(brokerSymbol: string): string {
  const broker = normalizeSymbol(brokerSymbol);
  if (!broker) return "";
  if (CRYPTO_DATA.has(broker)) return broker;

  let best = "";
  for (const choice of MARKET_UNIVERSE) {
    const data = normalizeSymbol(choice.data);
    const matches =
      broker.startsWith(data) || (broker.length >= 5 && data.startsWith(broker));
    if (matches && data.length > best.length) best = data;
  }

  return best || broker;
}

/** Mercado de datos que corresponde al símbolo del bróker. */
export function marketForBrokerSymbol(brokerSymbol: string): Market {
  return CRYPTO_DATA.has(dataSymbolFor(brokerSymbol)) ? "crypto" : "forex";
}

/** Símbolo de datos de cripto, para nombres tipo `BTCUSD` sin la T final. */
export function cryptoDataFor(brokerSymbol: string): string | null {
  const data = dataSymbolFor(brokerSymbol);
  return CRYPTO_DATA.has(data) ? data : null;
}
