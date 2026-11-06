import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import {
  listJoinedChats,
  setJoinedChatEnabled,
  telegramConnected,
} from "@/lib/telegram/client";

/**
 * Grupos y canales privados de la cuenta personal.
 *
 * GET  → lista los chats de la cuenta con su estado de lectura.
 * POST → activa o silencia un chat concreto.
 */
export async function GET(): Promise<Response> {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  if (!telegramConnected()) {
    return Response.json(
      {
        ok: false,
        error:
          "Conecta tu cuenta personal para ver los grupos y canales privados.",
      },
      { status: 409 },
    );
  }

  try {
    const chats = await listJoinedChats(user.id);
    return Response.json({ ok: true, chats });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "No se pudieron leer tus grupos y canales.",
      },
      { status: 502 },
    );
  }
}

export async function POST(request: Request): Promise<Response> {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const body = (await request.json().catch(() => null)) as {
    chatId?: unknown;
    title?: unknown;
    kind?: unknown;
    username?: unknown;
    enabled?: unknown;
  } | null;

  const chatId = typeof body?.chatId === "string" ? body.chatId.trim() : "";
  if (!chatId) {
    return Response.json(
      { ok: false, error: "Falta el chat que quieres activar o silenciar." },
      { status: 422 },
    );
  }

  const chat = await setJoinedChatEnabled(user.id, {
    chatId,
    title: typeof body?.title === "string" ? body.title : "",
    kind: typeof body?.kind === "string" ? body.kind : "",
    username: typeof body?.username === "string" ? body.username : "",
    enabled: Boolean(body?.enabled),
  });

  if (!chat) {
    return Response.json(
      { ok: false, error: "Ese chat no es válido." },
      { status: 422 },
    );
  }

  return Response.json({ ok: true, chat });
}
