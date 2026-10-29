import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { logoutTelegram, telegramAvailable } from "@/lib/telegram/client";

/** Cierra la sesión de Telegram de este PC (no la de tu móvil). */
export async function POST() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  if (!telegramAvailable()) {
    return Response.json(
      { ok: false, error: "La conexión se hace en la app de escritorio." },
      { status: 501 },
    );
  }

  await logoutTelegram();
  return Response.json({ ok: true });
}
