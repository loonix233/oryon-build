import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { executePendingSignals } from "@/lib/telegram/execute-stored";

/**
 * Ejecuta de golpe todas las órdenes pendientes de la bandeja.
 *
 * Con `all: true` se saltan el umbral de confianza (el usuario lo ha pedido
 * expresamente); sin él, solo entran las que lo superan.
 */
export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const body = (await request.json().catch(() => null)) as
    | { all?: boolean }
    | null;

  const summary = await executePendingSignals(user.id, {
    ignoreThreshold: body?.all === true,
  });

  return Response.json({
    ok: true,
    ...summary,
    message:
      summary.executed === 0 && summary.failed === 0
        ? "No hay órdenes pendientes."
        : `${summary.executed} ejecutada(s), ${summary.failed} no ejecutada(s).`,
  });
}
