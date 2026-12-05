/** Símbolos disponibles en el laboratorio. */
export const CRYPTO_SYMBOLS = [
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
] as const;

export const FOREX_SYMBOLS = [
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "AUDUSD",
  "USDCAD",
  "USDCHF",
  "NZDUSD",
  "EURGBP",
  "XAUUSD",
  "NAS100",
  "GER40",
] as const;

/**
 * Nombre visible de un símbolo. Los datos de cripto se piden como `BTCUSDT`,
 * pero en la interfaz se muestran como `BTCUSD` (sin la T final).
 */
export function displaySymbol(symbol: string): string {
  return symbol.replace(/USDT$/i, "USD");
}
