import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { limitUserAction } from "@/lib/rate-limit";
import { stopAllForUser } from "@/lib/risk/stop-all";

export const maxDuration = 60;

/**
 * Parada global de riesgo. No borra nada: detiene despliegues, cierra
 * posiciones gestionadas por Oryon y desactiva los pilotos automáticos.
 */
export async function POST() {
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

  try {
    const result = await stopAllForUser(user.id);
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
