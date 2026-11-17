import { authenticateAccount, normalizeEmail } from "@/lib/auth/accounts";
import { createSession } from "@/lib/auth/session";
import { createTwoFactorChallenge } from "@/lib/auth/two-factor";
import { prisma } from "@/lib/db";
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

    const account = await prisma.user.findUnique({
      where: { id: result.user.id },
      select: { twoFactorEnabledAt: true },
    });

    if (account?.twoFactorEnabledAt) {
      // La contraseña es correcta, pero todavía no hay sesión: el navegador
      // recibe un reto de un solo uso y debe enviar el código TOTP.
      const challenge = await createTwoFactorChallenge(result.user.id);
      return Response.json({
        ok: true,
        twoFactorRequired: true,
        challenge,
      });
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
