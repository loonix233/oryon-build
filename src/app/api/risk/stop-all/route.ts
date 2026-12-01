import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { limitUserAction } from "@/lib/rate-limit";
import { stopAllForUser, type StopScope } from "@/lib/risk/stop-all";

export const maxDuration = 60;

function parseScope(payload: unknown): StopScope {
  const scope = (payload as { scope?: unknown } | null)?.scope;
  return scope === "manual" || scope === "all" || scope === "oryon"
    ? scope
    : "oryon";
}

/**
 * Parada global de riesgo. No borra nada: detiene despliegues, cierra
 * posiciones gestionadas por Oryon y desactiva los pilotos automáticos.
 *
 * El cuerpo acepta `{ scope }`:
 *  - `oryon`  → solo posiciones con magic de Oryon (por defecto).
 *  - `manual` → solo las operaciones abiertas a mano por el usuario.
 *  - `all`    → ambas.
 */
export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const limited = await limitUserAction(
    user.id,
    "risk-stop-all",
    3,
    60_000,
    "La parada global se ha pulsado varias veces seguidas. Espera un minuto.",
  );
  if (limited) return limited;

  const payload = await request.json().catch(() => null);
  const scope = parseScope(payload);

  try {
    const result = await stopAllForUser(user.id, { scope });
    return Response.json({ ok: true, ...result });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "No se pudo completar la parada global.",
      },
      { status: 500 },
    );
  }
}
