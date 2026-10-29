import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { enableAlgoTrading } from "@/lib/desktop/algotrading";

/**
 * Enciende el «Trading algorítmico» de MetaTrader 5.
 *
 * Solo tiene sentido en la app de escritorio: la web no tiene MT5 al lado.
 */
export async function POST() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const result = await enableAlgoTrading();

  if (!result.ok) {
    return Response.json(
      { ok: false, error: result.error },
      { status: 422 },
    );
  }

  return Response.json({
    ok: true,
    already: result.already ?? false,
    restarted: result.restarted ?? false,
  });
}

export const maxDuration = 120;
