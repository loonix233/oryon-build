import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { createEmailToken, pruneEmailTokens } from "@/lib/auth/email-tokens";
import { prisma } from "@/lib/db";
import {
  appOrigin,
  sendVerificationEmail,
  verificationLink,
} from "@/lib/email/mailer";
import { limitEmailRequests } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const limited = limitEmailRequests(request);
  if (limited) return limited;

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
    const origin = appOrigin(request);
    const delivery = await sendVerificationEmail({
      to: account.email,
      token,
      origin,
    });
    await pruneEmailTokens();

    return Response.json({
      ok: true,
      message: "Te hemos enviado un correo con un enlace nuevo.",
      devLink:
        delivery === "outbox" && process.env.NODE_ENV !== "production"
          ? verificationLink(origin, token)
          : null,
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
