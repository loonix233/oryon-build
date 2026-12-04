import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { openDeploymentNow } from "@/lib/live/runtime";
import { limitUserAction } from "@/lib/rate-limit";

/**
 * Abre operaciones a mercado de forma manual, con la configuración del
 * despliegue (tamaño, SL/TP y cierre por porcentaje). No espera señal.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const limited = await limitUserAction(
    user.id,
    "live-open-manual",
    20,
    60_000,
    "Has abierto demasiadas operaciones seguidas. Espera un momento.",
  );
  if (limited) return limited;

  const { id } = await params;
  const body = (await request.json().catch(() => null)) as
    | { side?: unknown; count?: unknown }
    | null;
  const side = body?.side === "short" ? "short" : "long";
  const count =
    typeof body?.count === "number" && Number.isFinite(body.count)
      ? Math.trunc(body.count)
      : 0;

  const result = await openDeploymentNow(user.id, id, side, count);
  return Response.json(result, { status: result.ok ? 200 : 422 });
}
