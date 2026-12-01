import { getVerifiedApiUser } from "@/lib/auth/api";
import { testNotificationChannel } from "@/lib/notifications";
import type { NotificationChannel } from "@/lib/notifications/types";
import { limitUserAction } from "@/lib/rate-limit";

const CHANNELS = new Set<NotificationChannel>([
  "email",
  "telegram",
  "webhook",
  "push",
]);

export async function POST(request: Request) {
  const auth = await getVerifiedApiUser();
  if (!auth.ok) return auth.response;
  const user = auth.user;

  const limited = await limitUserAction(
    user.id,
    "notifications-test",
    12,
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

  const payload =
    body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const channel = String(payload.channel ?? "") as NotificationChannel;

  if (!CHANNELS.has(channel)) {
    return Response.json(
      { ok: false, error: "Canal de aviso no válido." },
      { status: 400 },
    );
  }

  try {
    const result = await testNotificationChannel(user.id, channel);
    return Response.json({ ok: result.ok, result });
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
