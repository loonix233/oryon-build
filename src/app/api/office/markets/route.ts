import { authorizeOffice } from "@/lib/office/access";
import { getMarketOverview, type MarketKind } from "@/lib/office/markets";

/** Cotizaciones + sparkline de crypto o bolsa. Datos públicos, sin claves. */
export async function GET(request: Request) {
  const unauthorized = await authorizeOffice(request);
  if (unauthorized) return unauthorized;

  const { searchParams } = new URL(request.url);
  const market: MarketKind = searchParams.get("market") === "stocks" ? "stocks" : "crypto";
  const symbols = (searchParams.get("symbols") ?? "")
    .split(",")
    .map((symbol) => symbol.trim())
    .filter(Boolean);

  try {
    const overview = await getMarketOverview(market, symbols);
    return Response.json(overview);
  } catch (error) {
    console.error("[office/markets] error:", error);
    return Response.json(
      {
        ok: false,
        error: "No se pudieron obtener los datos de mercado. Comprueba tu conexión.",
        code: "market_unavailable",
      },
      { status: 502 },
    );
  }
}
