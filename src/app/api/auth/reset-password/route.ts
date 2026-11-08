import { passwordError } from "@/lib/auth/accounts";
import {
  consumeEmailToken,
  findEmailToken,
  pruneEmailTokens,
} from "@/lib/auth/email-tokens";
import { createSession, destroyUserSessions } from "@/lib/auth/session";
import { hashPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/db";
import { tooManyResponse } from "@/lib/rate-limit";
import { checkTokenActionAttempt } from "@/lib/security/auth-rate-limit";

export async function POST(request: Request) {
  const limit = await checkTokenActionAttempt(request, "reset");
  if (!limit.allowed) {
    return tooManyResponse(limit.retryAfterSeconds);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { ok: false, error: "JSON no válido." },
      { status: 400 },
    );
  }

  const payload = body as { token?: unknown; password?: unknown };
  const token = typeof payload.token === "string" ? payload.token : "";
  const password = typeof payload.password === "string" ? payload.password : "";

  const invalid = passwordError(password);
  if (invalid) {
    return Response.json({ ok: false, error: invalid }, { status: 422 });
  }

  const found = await findEmailToken(token, "reset");
  if (!found) {
    return Response.json(
      {
        ok: false,
        error: "El enlace no es válido o ha caducado. Pide otro.",
      },
      { status: 400 },
    );
  }

  const consumed = await consumeEmailToken(found.id);
  if (!consumed) {
    return Response.json(
      { ok: false, error: "Este enlace ya se ha usado." },
      { status: 400 },
    );
  }

  const passwordHash = await hashPassword(password);

  await prisma.user.update({
    where: { id: found.userId },
    data: { passwordHash, emailVerifiedAt: new Date() },
  });

  // Cambiar la contraseña cierra todas las sesiones y abre una nueva.
  await destroyUserSessions(found.userId);
  await createSession(found.userId);
  await pruneEmailTokens();

  return Response.json({ ok: true });
}
