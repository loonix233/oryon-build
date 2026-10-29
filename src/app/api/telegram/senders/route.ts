import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";
import {
  resolveSender,
  telegramAvailable,
  telegramConnected,
} from "@/lib/telegram/client";
import { ensureTelegramSchema } from "@/lib/telegram/schema";

/**
 * Añade un remitente a la lista blanca.
 *
 * El nombre visible no sirve como filtro: se resuelve el @usuario y se guarda
 * su id numérico, que no cambia aunque se renombre la cuenta.
 */
export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  if (!telegramAvailable()) {
    return Response.json(
      { ok: false, error: "La lista se gestiona en la app de escritorio." },
      { status: 501 },
    );
  }
  if (!telegramConnected()) {
    return Response.json(
      { ok: false, error: "Conecta tu cuenta de Telegram primero." },
      { status: 409 },
    );
  }

  await ensureTelegramSchema();

  const body = (await request.json().catch(() => null)) as {
    username?: unknown;
    chatRef?: unknown;
  } | null;

  const username =
    typeof body?.username === "string" ? body.username.trim() : "";
  const chatRef = typeof body?.chatRef === "string" ? body.chatRef.trim() : "";

  if (!username) {
    return Response.json(
      { ok: false, error: "Escribe el @usuario del trader." },
      { status: 400 },
    );
  }

  const resolved = await resolveSender(username);
  if (!resolved || !resolved.id) {
    return Response.json(
      {
        ok: false,
        error:
          "No encuentro ese usuario. Comprueba el @usuario y que tu cuenta comparta chat o grupo con él.",
      },
      { status: 422 },
    );
  }

  try {
    const created = await prisma.telegramSender.create({
      data: {
        userId: user.id,
        chatRef,
        senderId: resolved.id,
        username: resolved.username,
        name: resolved.name,
      },
    });
    return Response.json({ ok: true, sender: created }, { status: 201 });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") {
      return Response.json(
        { ok: false, error: "Ese remitente ya está en la lista." },
        { status: 409 },
      );
    }
    throw error;
  }
}
