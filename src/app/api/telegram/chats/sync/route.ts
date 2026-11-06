import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { syncJoinedChats, telegramConnected } from "@/lib/telegram/client";

/**
 * Lee los últimos 20 mensajes de los chats privados activados.
 *
 * No duplica nada: los mensajes ya guardados se saltan. Se usa al abrir el
 * panel por primera vez y para recuperar lo publicado con la app cerrada.
 */
export async function POST(): Promise<Response> {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  if (!telegramConnected()) {
    return Response.json(
      {
        ok: false,
        error: "Conecta tu cuenta personal para leer tus chats privados.",
      },
      { status: 409 },
    );
  }

  try {
    const results = await syncJoinedChats(user.id);
    const saved = results.reduce((total, item) => total + item.saved, 0);
    return Response.json({ ok: true, saved, results });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "No se pudieron leer tus chats.",
      },
      { status: 502 },
    );
  }
}
