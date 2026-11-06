import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import {
  hasTelegramSession,
  resumeTelegram,
  telegramAvailable,
  telegramConnected,
} from "@/lib/telegram/client";

/**
 * Retoma la sesión personal guardada en este PC.
 *
 * Se usa cuando el arranque no pudo reconectarla (por ejemplo, tras un corte de
 * red): el usuario pulsa «Reconectar» y no tiene que volver a meter el código.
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

  if (!(await hasTelegramSession())) {
    return Response.json(
      {
        ok: false,
        error:
          "No hay ninguna sesión guardada en este PC. Entra con tu cuenta para crear una.",
      },
      { status: 409 },
    );
  }

  await resumeTelegram();
  return Response.json({ ok: true, connected: telegramConnected() });
}

export const maxDuration = 60;
