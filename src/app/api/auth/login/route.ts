import { authenticateAccount, normalizeEmail } from "@/lib/auth/accounts";
import { createSession } from "@/lib/auth/session";
import { tooManyResponse } from "@/lib/rate-limit";
import {
  checkLoginAttempt,
  recordLoginFailure,
  recordLoginSuccess,
} from "@/lib/security/auth-rate-limit";

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { ok: false, error: "JSON no válido." },
      { status: 400 },
    );
  }

  const payload = body as { email?: unknown; password?: unknown };
  const email = normalizeEmail(payload.email) ?? "";

  const limit = await checkLoginAttempt(request, email);
  if (!limit.allowed) {
    return tooManyResponse(limit.retryAfterSeconds);
  }

  try {
    const result = await authenticateAccount(payload);

    if (!result.ok) {
      await recordLoginFailure(request, email);
      return Response.json(
        { ok: false, error: result.error },
        { status: result.status },
      );
    }

    await recordLoginSuccess(request, email);
    await createSession(result.user.id);

    return Response.json({ ok: true, user: result.user });
  } catch (error) {
    console.error("[auth/login]", error);
    return Response.json(
      { ok: false, error: "No se pudo iniciar sesión. Inténtalo de nuevo." },
      { status: 500 },
    );
  }
}
