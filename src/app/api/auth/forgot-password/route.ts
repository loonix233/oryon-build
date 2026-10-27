import { normalizeEmail } from "@/lib/auth/accounts";
import { createEmailToken, pruneEmailTokens } from "@/lib/auth/email-tokens";
import { prisma } from "@/lib/db";
import {
  appOrigin,
  emailDelivery,
  resetPasswordLink,
  sendPasswordResetEmail,
} from "@/lib/email/mailer";
import { limitEmailRequests } from "@/lib/rate-limit";

/**
 * Pide un enlace de recuperación. La respuesta es siempre la misma exista o no
 * la cuenta: así no se puede averiguar qué correos están registrados.
 */
export async function POST(request: Request) {
  const limited = limitEmailRequests(request);
  if (limited) return limited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { ok: false, error: "JSON no válido." },
      { status: 400 },
    );
  }

  const payload = body as { email?: unknown };
  const email = normalizeEmail(payload.email);

  if (!email) {
    return Response.json(
      { ok: false, error: "Escribe un correo válido." },
      { status: 422 },
    );
  }

  let devLink: string | null = null;

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, passwordHash: true },
    });

    if (user?.passwordHash) {
      const origin = appOrigin(request);
      const token = await createEmailToken(user.id, "reset");
      const delivery = await sendPasswordResetEmail({
        to: user.email,
        token,
        origin,
      });

      // En desarrollo el correo no sale: se devuelve el enlace para que la
      // pantalla lo muestre y no haya que bucear en la consola.
      if (delivery === "outbox" && process.env.NODE_ENV !== "production") {
        devLink = resetPasswordLink(origin, token);
      }
    }

    await pruneEmailTokens();
  } catch (error) {
    // No se revela el fallo de envío: la respuesta sigue siendo genérica.
    console.error("[auth/forgot-password]", error);
  }

  return Response.json({
    ok: true,
    message:
      "Si existe una cuenta con ese correo, te hemos enviado un enlace para cambiar la contraseña.",
    delivery: emailDelivery(),
    devLink,
  });
}
