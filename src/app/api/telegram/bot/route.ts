import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { connectTelegramBot, disconnectTelegramBot } from "@/lib/telegram/bot";

/**
 * Modo bot propio: el usuario pega el token que le da @BotFather.
 *
 * Es obligatorio para usar Telegram en Oryon. La Bot API lee los mensajes de
 * los chats donde esté el bot.
 */
export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const body = (await request.json().catch(() => null)) as {
    token?: unknown;
  } | null;

  const token = typeof body?.token === "string" ? body.token.trim() : "";
  if (!token) {
    return Response.json(
      { ok: false, error: "Pega el token que te dio @BotFather." },
      { status: 400 },
    );
  }

  const result = await connectTelegramBot({ userId: user.id, token });
  return Response.json(result, { status: result.ok ? 200 : 422 });
}

export async function DELETE() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  await disconnectTelegramBot(user.id);
  return Response.json({ ok: true });
}

export const maxDuration = 60;
