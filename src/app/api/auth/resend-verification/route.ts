import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { createEmailToken, pruneEmailTokens } from "@/lib/auth/email-tokens";
import { prisma } from "@/lib/db";
import { appOrigin, sendVerificationEmail } from "@/lib/email/mailer";
import { tooManyResponse } from "@/lib/rate-limit";
import { checkEmailActionAttempt } from "@/lib/security/auth-rate-limit";

export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const limit = await checkEmailActionAttempt(request, user.email, "resend");
  if (!limit.allowed) {
    return tooManyResponse(
      limit.retryAfterSeconds,
      "Has pedido demasiados correos. Espera un rato y vuelve a intentarlo.",
    );
  }

  if (user.emailVerifiedAt) {
    return Response.json({
      ok: true,
      alreadyVerified: true,
      message: "Tu correo ya está verificado.",
    });
  }

  try {
    const account = await prisma.user.findUnique({
      where: { id: user.id },
      select: { email: true },
    });

    if (!account) {
      return Response.json(
        { ok: false, error: "La cuenta ya no existe." },
        { status: 404 },
      );
    }

    const token = await createEmailToken(user.id, "verify");
    await sendVerificationEmail({
      to: account.email,
      token,
      origin: appOrigin(request),
    });
    await pruneEmailTokens();

    return Response.json({
      ok: true,
      message: "Te hemos enviado un correo con un enlace nuevo.",
    });
  } catch (error) {
    console.error("[auth/resend-verification]", error);
    return Response.json(
      {
        ok: false,
        error:
          "No se pudo enviar el correo. Revisa la configuración de envío e inténtalo de nuevo.",
      },
      { status: 503 },
    );
  }
}
