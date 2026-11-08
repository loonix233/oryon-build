import { normalizeEmail } from "@/lib/auth/accounts";
import { createEmailToken, pruneEmailTokens } from "@/lib/auth/email-tokens";
import { prisma } from "@/lib/db";
import { appOrigin, sendPasswordResetEmail } from "@/lib/email/mailer";
import { tooManyResponse } from "@/lib/rate-limit";
import { checkEmailActionAttempt } from "@/lib/security/auth-rate-limit";

/**
 * Pide un enlace de recuperación. La respuesta es siempre la misma exista o no
 * la cuenta: así no se puede averiguar qué correos están registrados.
 */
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

  const payload = body as { email?: unknown };
  const email = normalizeEmail(payload.email);

  const limit = await checkEmailActionAttempt(
    request,
    email ?? "",
    "forgot",
  );
  if (!limit.allowed) {
    return tooManyResponse(
      limit.retryAfterSeconds,
      "Has pedido demasiados enlaces. Espera un rato y vuelve a intentarlo.",
    );
  }

  if (!email) {
    return Response.json(
      { ok: false, error: "Escribe un correo válido." },
      { status: 422 },
    );
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, passwordHash: true },
    });

    if (user?.passwordHash) {
      const token = await createEmailToken(user.id, "reset");
      await sendPasswordResetEmail({
        to: user.email,
        token,
        origin: appOrigin(request),
      });
    }

    await pruneEmailTokens();
  } catch (error) {
    // No se revela el fallo de envío: la respuesta sigue siendo genérica.
    console.error("[auth/forgot-password]", error);
  }

  return Response.json({
    ok: true,
    message:
      "Si existe una cuenta con ese correo, te hemos enviado un enlace para cambiar la contraseña. Si habías pedido otro antes, usa el más reciente: los anteriores dejan de valer.",
  });
}
