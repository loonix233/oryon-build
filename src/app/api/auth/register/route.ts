import { normalizeEmail, registerAccount } from "@/lib/auth/accounts";
import { createEmailToken, pruneEmailTokens } from "@/lib/auth/email-tokens";
import { createSession } from "@/lib/auth/session";
import { appOrigin, sendVerificationEmail } from "@/lib/email/mailer";
import { clientKey, tooManyResponse } from "@/lib/rate-limit";
import { checkRegisterAttempt } from "@/lib/security/auth-rate-limit";
import { turnstileConfigured, verifyTurnstile } from "@/lib/security/turnstile";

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

  const payload = body as {
    email?: unknown;
    password?: unknown;
    name?: unknown;
    acceptWeakPassword?: unknown;
    turnstileToken?: unknown;
  };

  const email = normalizeEmail(payload.email) ?? "";

  if (turnstileConfigured()) {
    const token =
      typeof payload.turnstileToken === "string" ? payload.turnstileToken : "";
    if (!(await verifyTurnstile(token, clientKey(request)))) {
      return Response.json(
        {
          ok: false,
          error:
            "No hemos podido comprobar que no eres un robot. Vuelve a intentarlo.",
        },
        { status: 403 },
      );
    }
  }

  const limit = await checkRegisterAttempt(request, email);
  if (!limit.allowed) {
    return tooManyResponse(
      limit.retryAfterSeconds,
      "Demasiados registros desde esta conexión. Espera un rato y vuelve a intentarlo.",
    );
  }

  try {
    const result = await registerAccount(payload);

    if (!result.ok) {
      return Response.json(
        { ok: false, error: result.error },
        { status: result.status },
      );
    }

    await createSession(result.user.id);

    // La cuenta ya existe aunque el correo falle: se avisa en `/cuenta`.
    const token = await createEmailToken(result.user.id, "verify");
    const delivery = await sendVerificationEmail({
      to: result.user.email,
      token,
      origin: appOrigin(request),
    }).catch((error) => {
      console.error("[auth/register] no se pudo enviar la verificación", error);
      return null;
    });

    await pruneEmailTokens();

    return Response.json(
      { ok: true, user: result.user, verification: delivery ?? "failed" },
      { status: 201 },
    );
  } catch (error) {
    console.error("[auth/register]", error);
    return Response.json(
      { ok: false, error: "No se pudo crear la cuenta. Inténtalo de nuevo." },
      { status: 500 },
    );
  }
}
