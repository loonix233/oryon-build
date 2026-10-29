import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";

/** Quita un remitente de la lista blanca. */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const { id } = await params;
  const result = await prisma.telegramSender.deleteMany({
    where: { id, userId: user.id },
  });

  return Response.json({ ok: true, deleted: result.count });
}
