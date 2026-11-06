import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";

/** Vacía la bandeja de mensajes de Telegram. */
export async function DELETE() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const result = await prisma.signal.deleteMany({ where: { userId: user.id } });
  return Response.json({ ok: true, deleted: result.count });
}
