import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { regenerateRecoveryCodes } from "@/lib/auth/two-factor";
import { tooManyResponse } from "@/lib/rate-limit";
import { checkUserActionAttempt } from "@/lib/security/auth-rate-limit";

export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const limit = await checkUserActionAttempt(
    user.id,
    "two-factor-recovery",
    5,
    15 * 60_000,
  );
  if (!limit.allowed) {
    return tooManyResponse(
      limit.retryAfterSeconds,
      "Demasiados intentos. Espera unos minutos.",
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "JSON no válido." }, { status: 400 });
  }

  const payload = body as { password?: unknown; code?: unknown };
  const password =
    typeof payload.password === "string" ? payload.password : "";
  const code = typeof payload.code === "string" ? payload.code : "";

  if (!password || !code) {
    return Response.json(
      { ok: false, error: "Faltan la contraseña o el código." },
      { status: 400 },
    );
  }

  const result = await regenerateRecoveryCodes(user.id, { password, code });
  if (!result.ok) {
    return Response.json(
      { ok: false, error: result.error },
      { status: result.status },
    );
  }

  return Response.json({ ok: true, recoveryCodes: result.recoveryCodes });
}
