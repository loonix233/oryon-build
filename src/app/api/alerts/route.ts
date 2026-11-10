import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import {
  createPriceAlert,
  listPriceAlerts,
  type PriceAlertInput,
} from "@/lib/alerts/price-alerts";
import { limitUserAction } from "@/lib/rate-limit";

export async function GET() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const alerts = await listPriceAlerts(user.id);
  return Response.json({ ok: true, alerts });
}

export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const limited = await limitUserAction(
    user.id,
    "price-alert-create",
    30,
    60 * 60_000,
    "Has creado demasiadas alertas seguidas. Espera un rato.",
  );
  if (limited) return limited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "JSON no válido." }, { status: 400 });
  }

  const result = await createPriceAlert(
    user.id,
    (body ?? {}) as Partial<PriceAlertInput>,
  );

  if (!result.ok) {
    return Response.json({ ok: false, error: result.error }, { status: 422 });
  }

  return Response.json({ ok: true, alert: result.alert }, { status: 201 });
}
