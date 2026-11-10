import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { checkSingleAlert } from "@/lib/alerts/price-alerts";
import { limitUserAction } from "@/lib/rate-limit";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const limited = await limitUserAction(
    user.id,
    "price-alert-check-one",
    40,
    60_000,
    "Has comprobado las alertas demasiadas veces seguidas. Espera un minuto.",
  );
  if (limited) return limited;

  const { id } = await params;
  const result = await checkSingleAlert(user.id, id);
  if (!result) {
    return Response.json(
      { ok: false, error: "La alerta no existe." },
      { status: 404 },
    );
  }

  return Response.json({ ok: true, result });
}
