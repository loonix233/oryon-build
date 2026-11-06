import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { removeTelegramChannel } from "@/lib/telegram/client";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const { id } = await context.params;
  const removed = await removeTelegramChannel(user.id, id);
  if (!removed) {
    return Response.json(
      { ok: false, error: "Ese canal ya no está en la lista." },
      { status: 404 },
    );
  }
  return Response.json({ ok: true });
}
