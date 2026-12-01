/** Símbolos sugeridos para alertas de precio (cripto, forex, metales e índices). */

export const ALERT_CRYPTO_SYMBOLS = [
  "BTCUSDT",
  "ETHUSDT",
  "SOLUSDT",
  "BNBUSDT",
  "XRPUSDT",
  "ADAUSDT",
  "DOGEUSDT",
  "AVAXUSDT",
  "DOTUSDT",
  "LINKUSDT",
  "LTCUSDT",
  "TRXUSDT",
  "BCHUSDT",
  "NEARUSDT",
  "ATOMUSDT",
  "SUIUSDT",
  "APTUSDT",
  "ARBUSDT",
  "OPUSDT",
  "TONUSDT",
] as const;

export const ALERT_FOREX_SYMBOLS = [
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "USDCHF",
  "USDCAD",
  "AUDUSD",
  "NZDUSD",
  "EURGBP",
  "EURJPY",
  "EURCHF",
  "EURAUD",
  "EURCAD",
  "GBPJPY",
  "GBPCHF",
  "GBPAUD",
  "AUDJPY",
  "AUDCAD",
  "AUDNZD",
  "NZDJPY",
  "CADJPY",
  "CHFJPY",
  "XAUUSD",
  "XAGUSD",
  "NAS100",
  "GER40",
  "USOIL",
  "UKOIL",
] as const;

/** El mercado sale del propio símbolo cuando está en las listas. */
export function alertMarketFor(symbol: string): "crypto" | "forex" {
  return (ALERT_CRYPTO_SYMBOLS as readonly string[]).includes(symbol)
    ? "crypto"
    : "forex";
}
