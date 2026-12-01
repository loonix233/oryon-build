import { createSession, destroyUserSessions } from "@/lib/auth/session";
import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { passwordError } from "@/lib/auth/password-policy";
import { prisma } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { tooManyResponse } from "@/lib/rate-limit";
import { checkUserActionAttempt } from "@/lib/security/auth-rate-limit";
import { breachedPasswordError } from "@/lib/security/breached-password";

export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const limit = await checkUserActionAttempt(
    user.id,
    "password-change",
    5,
    15 * 60_000,
  );
  if (!limit.allowed) {
    return tooManyResponse(
      limit.retryAfterSeconds,
      "Demasiados intentos de cambio de contraseña. Espera un rato.",
    );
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

  const payload = body as {
    currentPassword?: unknown;
    newPassword?: unknown;
    acceptWeakPassword?: unknown;
  };

  const currentPassword =
    typeof payload.currentPassword === "string" ? payload.currentPassword : "";
  const newPassword =
    typeof payload.newPassword === "string" ? payload.newPassword : "";

  if (!currentPassword || !newPassword) {
    return Response.json(
      { ok: false, error: "Faltan la contraseña actual y la nueva." },
      { status: 400 },
    );
  }

  const invalid = passwordError(newPassword, {
    acceptWeak: payload.acceptWeakPassword === true,
  });
  if (invalid) {
    return Response.json({ ok: false, error: invalid }, { status: 422 });
  }

  const breached = await breachedPasswordError(newPassword);
  if (breached) {
    return Response.json({ ok: false, error: breached }, { status: 422 });
  }

  const account = await prisma.user.findUnique({
    where: { id: user.id },
    select: { passwordHash: true },
  });

  if (!account || !account.passwordHash) {
    return Response.json(
      {
        ok: false,
        error: "No se puede cambiar la contraseña de esta cuenta.",
      },
      { status: 400 },
    );
  }

  const valid = await verifyPassword(currentPassword, account.passwordHash);
  if (!valid) {
    return Response.json(
      { ok: false, error: "La contraseña actual no es correcta." },
      { status: 401 },
    );
  }

  const passwordHash = await hashPassword(newPassword);

  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash },
  });

  await destroyUserSessions(user.id);
  await createSession(user.id);

  return Response.json({ ok: true });
}
