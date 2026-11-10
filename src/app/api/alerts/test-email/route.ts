import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { sendTestAlertEmail } from "@/lib/alerts/price-alerts";
import { limitUserAction } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const limited = await limitUserAction(
    user.id,
    "price-alert-test-email",
    6,
    10 * 60_000,
    "Has enviado demasiadas pruebas seguidas. Espera unos minutos.",
  );
  if (limited) return limited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "JSON no válido." }, { status: 400 });
  }

  const email = String((body as { email?: unknown } | null)?.email ?? "")
    .trim()
    .toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return Response.json(
      { ok: false, error: "El correo no es válido." },
      { status: 422 },
    );
  }

  try {
    await sendTestAlertEmail(email);
    return Response.json({ ok: true });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : "No se pudo enviar la prueba.",
      },
      { status: 502 },
    );
  }
}
