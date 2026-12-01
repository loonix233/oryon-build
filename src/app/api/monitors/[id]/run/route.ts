import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { ensureTradingFeatureSchema } from "@/lib/persistence/feature-schema";
import { executeMonitor } from "@/lib/monitors/runner";
import { limitUserAction } from "@/lib/rate-limit";

export const maxDuration = 60;

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();
  await ensureTradingFeatureSchema();

  const { id } = await context.params;
  const limited = await limitUserAction(
    user.id,
    `monitor-run:${id}`,
    2,
    60_000,
    "Este monitor se ha ejecutado varias veces seguidas. Espera un minuto.",
  );
  if (limited) return limited;

  try {
    const result = await executeMonitor(id, {
      userId: user.id,
      reschedule: false,
    });
    return Response.json({ ok: true, result });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "No se pudo ejecutar el monitor.";

    // Un monitor de otra cuenta se trata como inexistente, no como un fallo
    // del servidor: ni 500 ni pistas sobre si el id existe.
    return Response.json(
      { ok: false, error: message },
      { status: message === "El monitor no existe." ? 404 : 500 },
    );
  }
}
