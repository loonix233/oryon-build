/** Conversión de símbolos entre Oryon, Binance y Yahoo Finance. */

export function toBinanceSymbol(symbol: string): string {
  const normalized = symbol.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const quoteAliases = ["USDT", "USDC", "FDUSD", "BUSD", "BTC", "ETH", "BNB"];
  if (quoteAliases.some((quote) => normalized.endsWith(quote))) return normalized;
  if (normalized.endsWith("USD")) return `${normalized.slice(0, -3)}USDT`;
  return normalized;
}

export function toYahooSymbol(symbol: string): string {
  const normalized = symbol.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (normalized === "XAUUSD") return "GC=F";
  if (normalized === "XAGUSD") return "SI=F";
  if (normalized === "NAS100") return "NQ=F";
  if (normalized === "GER40") return "FDAX=F";
  if (normalized === "USOIL") return "CL=F";
  if (normalized === "UKOIL") return "BRN=F";
  if (
    normalized.endsWith("USD") ||
    normalized.endsWith("EUR") ||
    normalized.endsWith("GBP") ||
    normalized.endsWith("JPY") ||
    normalized.endsWith("CHF") ||
    normalized.endsWith("AUD") ||
    normalized.endsWith("CAD") ||
    normalized.endsWith("NZD")
  ) {
    return `${normalized}=X`;
  }
  return normalized;
}

export function inferMarket(symbol: string): "crypto" | "forex" {
  const normalized = symbol.toUpperCase();
  return /(USDT|USDC|FDUSD|BUSD)$/.test(normalized) ||
    normalized === "BTC" ||
    normalized === "ETH"
    ? "crypto"
    : "forex";
}
