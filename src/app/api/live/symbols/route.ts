import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { bridgeSymbols } from "@/lib/live/bridge";

export async function GET(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") ?? "").trim();

  try {
    const { symbols } = await bridgeSymbols(query, 30);
    return Response.json({ ok: true, symbols });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "No se pudo consultar el puente de MT5.",
        symbols: [],
      },
      { status: 503 },
    );
  }
}
