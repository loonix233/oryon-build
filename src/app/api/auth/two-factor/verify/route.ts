import { createSession } from "@/lib/auth/session";
import { verifyTwoFactorChallenge } from "@/lib/auth/two-factor";
import { tooManyResponse } from "@/lib/rate-limit";
import {
  checkTwoFactorAttempt,
  recordLoginSuccess,
  recordTwoFactorFailure,
} from "@/lib/security/auth-rate-limit";

/**
 * Segundo paso del login: cambia el reto temporal por una sesión.
 *
 * Acepta un código TOTP de seis dígitos o uno de los códigos de recuperación.
 * El reto solo puede usarse una vez y caduca a los cinco minutos.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "JSON no válido." }, { status: 400 });
  }

  const payload = body as { challenge?: unknown; code?: unknown };
  const challenge =
    typeof payload.challenge === "string" ? payload.challenge.trim() : "";
  const code = typeof payload.code === "string" ? payload.code.trim() : "";

  if (!challenge || !code) {
    return Response.json(
      { ok: false, error: "Falta el reto o el código." },
      { status: 400 },
    );
  }

  const limit = await checkTwoFactorAttempt(request, challenge);
  if (!limit.allowed) {
    return tooManyResponse(
      limit.retryAfterSeconds,
      "Demasiados intentos de código. Espera un rato.",
    );
  }

  try {
    const result = await verifyTwoFactorChallenge(challenge, code);

    if (!result.ok) {
      await recordTwoFactorFailure(request, challenge);
      return Response.json(
        { ok: false, error: result.error, expired: result.expired },
        { status: 401 },
      );
    }

    await recordLoginSuccess(request, result.user.email);
    await createSession(result.user.id);

    return Response.json({
      ok: true,
      user: result.user,
      usedRecoveryCode: result.usedRecoveryCode,
      recoveryCodesRemaining: result.recoveryCodesRemaining,
    });
  } catch (error) {
    console.error("[auth/two-factor/verify]", error);
    return Response.json(
      { ok: false, error: "No se pudo comprobar el código. Inténtalo de nuevo." },
      { status: 500 },
    );
  }
}
