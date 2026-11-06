import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { logoutTelegram, telegramAvailable } from "@/lib/telegram/client";
import { disconnectTelegramBot } from "@/lib/telegram/bot";

/**
 * Apaga Telegram en este PC.
 *
 * Desconecta el bot (si lo hay) y cierra la cuenta personal borrando su sesión.
 * Para desconectar solo el bot está `DELETE /api/telegram/bot`.
 */
export async function POST() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  if (!telegramAvailable()) {
    return Response.json(
      { ok: false, error: "La conexión se hace en la app de escritorio." },
      { status: 501 },
    );
  }

  await disconnectTelegramBot(user.id, { resumeUser: false });
  await logoutTelegram(user.id);
  return Response.json({ ok: true });
}
