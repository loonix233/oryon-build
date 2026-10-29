import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { submitCode, telegramAvailable } from "@/lib/telegram/client";

/** Paso 2: código que llega a la app de Telegram. */
export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  if (!telegramAvailable()) {
    return Response.json(
      { ok: false, error: "La conexión se hace en la app de escritorio." },
      { status: 501 },
    );
  }

  const body = (await request.json().catch(() => null)) as { code?: unknown };
  const code = typeof body?.code === "string" ? body.code.trim() : "";

  if (code.length < 4) {
    return Response.json(
      { ok: false, error: "Escribe el código que acaba de llegar." },
      { status: 400 },
    );
  }

  const result = await submitCode(code);
  return Response.json(result, { status: result.ok ? 200 : 422 });
}

export const maxDuration = 60;
