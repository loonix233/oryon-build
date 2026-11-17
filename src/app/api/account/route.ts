import { destroySession, destroyUserSessions } from "@/lib/auth/session";
import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/auth/password";

export async function DELETE(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { ok: false, error: "JSON no válido." },
      { status: 400 },
    );
  }

  const payload = body as { password?: unknown };
  const password = typeof payload.password === "string" ? payload.password : "";

  if (!password) {
    return Response.json(
      { ok: false, error: "Escribe tu contraseña para confirmar." },
      { status: 400 },
    );
  }

  const account = await prisma.user.findUnique({
    where: { id: user.id },
    select: { passwordHash: true, email: true },
  });

  if (!account || !account.passwordHash) {
    return Response.json(
      { ok: false, error: "No se puede borrar esta cuenta." },
      { status: 400 },
    );
  }

  const valid = await verifyPassword(password, account.passwordHash);
  if (!valid) {
    return Response.json(
      { ok: false, error: "La contraseña no es correcta." },
      { status: 401 },
    );
  }

  // Libera las plazas de equipo antes de borrar la cuenta: la FK de miembro
  // usa SetNull y, sin esto, la plaza quedaría ocupada para siempre.
  await prisma.teamMember.deleteMany({
    where: { userId: user.id, ownerId: { not: user.id } },
  });
  await destroyUserSessions(user.id);
  await prisma.user.delete({ where: { id: user.id } });
  await destroySession();

  return Response.json({ ok: true });
}
