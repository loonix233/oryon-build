import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { limitUserAction } from "@/lib/rate-limit";
import { submitPassword, telegramAvailable } from "@/lib/telegram/client";

/** Paso 3: contraseÃ±a de verificaciÃ³n en dos pasos, si la cuenta la tiene. */
export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const limited = await limitUserAction(
    user.id,
    "telegram-login",
    10,
    10 * 60_000,
    "Demasiados intentos de conexión con Telegram. Espera unos minutos.",
  );
  if (limited) return limited;

  if (!telegramAvailable()) {
    return Response.json(
      { ok: false, error: "La conexiÃ³n se hace en la app de escritorio." },
      { status: 501 },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    password?: unknown;
  };
  const password = typeof body?.password === "string" ? body.password : "";

  if (password.length === 0) {
    return Response.json(
      { ok: false, error: "Escribe la contraseÃ±a de dos pasos." },
      { status: 400 },
    );
  }

  const result = await submitPassword(password);
  return Response.json(result, { status: result.ok ? 200 : 422 });
}

export const maxDuration = 60;
