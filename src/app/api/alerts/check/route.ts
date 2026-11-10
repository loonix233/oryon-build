import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { checkUserAlerts } from "@/lib/alerts/price-alerts";
import { limitUserAction } from "@/lib/rate-limit";

export async function POST() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const limited = await limitUserAction(
    user.id,
    "price-alert-check-all",
    12,
    60_000,
    "Has comprobado las alertas demasiadas veces seguidas. Espera un minuto.",
  );
  if (limited) return limited;

  const results = await checkUserAlerts(user.id);
  return Response.json({
    ok: true,
    checked: results.length,
    triggered: results.filter((result) => result.emailSent).length,
    errors: results.filter((result) => result.error).length,
    results,
  });
}
