import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { getQuotes } from "@/lib/dashboard/quotes";
import { inferMarket } from "@/lib/dashboard/symbols";
import type { Market } from "@/lib/market/types";

export async function GET(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const { searchParams } = new URL(request.url);
  const symbols = (searchParams.get("symbols") ?? "")
    .split(",")
    .map((symbol) => symbol.trim())
    .filter(Boolean)
    .slice(0, 30);
  const markets = (searchParams.get("markets") ?? "")
    .split(",")
    .map((market) => market.trim());

  if (symbols.length === 0) {
    return Response.json({ quotes: [] });
  }

  const pairs = symbols.map((symbol, index): { symbol: string; market: Market } => {
    const market = markets[index];
    return {
      symbol,
      market: market === "crypto" || market === "forex" ? market : inferMarket(symbol),
    };
  });

  const quotes = await getQuotes(pairs);
  return Response.json({ quotes });
}
