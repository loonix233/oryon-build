import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { limitUserAction } from "@/lib/rate-limit";
import { startLogin, telegramAvailable } from "@/lib/telegram/client";

/** Paso 1 del acceso: api_id, api_hash y telÃ©fono. */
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
    apiId?: unknown;
    apiHash?: unknown;
    phone?: unknown;
  } | null;

  const apiId =
    typeof body?.apiId === "number" ? body.apiId : Number(body?.apiId ?? 0);
  const apiHash = typeof body?.apiHash === "string" ? body.apiHash.trim() : "";
  const phone = typeof body?.phone === "string" ? body.phone.trim() : "";

  if (!Number.isInteger(apiId) || apiId <= 0 || !apiHash || phone.length < 6) {
    return Response.json(
      {
        ok: false,
        error:
          "Rellena api_id, api_hash y el telÃ©fono con prefijo internacional (por ejemplo +34600111222).",
      },
      { status: 400 },
    );
  }

  const result = await startLogin({ apiId, apiHash, phone, userId: user.id });
  return Response.json(result, { status: result.ok ? 200 : 422 });
}

export const maxDuration = 60;
