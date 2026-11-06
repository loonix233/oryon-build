import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";
import {
  resolveSender,
  telegramAvailable,
  telegramConnected,
} from "@/lib/telegram/client";
import { telegramBotActive } from "@/lib/telegram/bot";
import { ensureTelegramSchema } from "@/lib/telegram/schema";

/**
 * Añade un remitente a la lista blanca.
 *
 * Con la cuenta personal se resuelve un @usuario. Con el bot se manda el id
 * que ya detectó en un chat, porque la Bot API no puede buscar @usuarios.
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

  if (!telegramConnected() && !telegramBotActive()) {
    return Response.json(
      { ok: false, error: "Conecta tu cuenta de Telegram o el bot primero." },
      { status: 409 },
    );
  }

  await ensureTelegramSchema();

  const body = (await request.json().catch(() => null)) as {
    username?: unknown;
    chatRef?: unknown;
    senderId?: unknown;
    name?: unknown;
    chatOnly?: unknown;
  } | null;

  const username =
    typeof body?.username === "string" ? body.username.trim() : "";
  const chatRef = typeof body?.chatRef === "string" ? body.chatRef.trim() : "";
  const explicitId =
    typeof body?.senderId === "string" ? body.senderId.trim() : "";
  const explicitName = typeof body?.name === "string" ? body.name.trim() : "";
  const chatOnly = body?.chatOnly === true;

  // «Leer todo este chat»: una regla con remitente vacío deja pasar a
  // cualquiera que escriba en ese canal o grupo concreto.
  if (chatOnly) {
    if (!chatRef) {
      return Response.json(
        { ok: false, error: "Elige el chat que quieres leer." },
        { status: 400 },
      );
    }
    try {
      const created = await prisma.telegramSender.create({
        data: {
          userId: user.id,
          chatRef,
          senderId: "",
          username: "",
          name: "Todo el chat",
        },
      });
      return Response.json({ ok: true, sender: created }, { status: 201 });
    } catch (error) {
      if ((error as { code?: string }).code === "P2002") {
        return Response.json(
          { ok: false, error: "Ese chat ya se está leyendo entero." },
          { status: 409 },
        );
      }
      throw error;
    }
  }

  let senderId = "";
  let name = explicitName;
  let resolvedUsername = username.replace(/^@/, "");

  if (explicitId) {
    // Remitente ya identificado por su id numérico.
    if (!/^-?\d+$/.test(explicitId)) {
      return Response.json(
        { ok: false, error: "El id del remitente no es válido." },
        { status: 400 },
      );
    }
    senderId = explicitId;
  } else {
    if (!username) {
      return Response.json(
        { ok: false, error: "Escribe el @usuario del trader." },
        { status: 400 },
      );
    }
    if (!telegramConnected()) {
      return Response.json(
        {
          ok: false,
          error:
            "Para buscar @usuarios conecta tu cuenta personal. Con el bot, añade al trader desde los remitentes detectados.",
        },
        { status: 409 },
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

    senderId = resolved.id;
    name = resolved.name;
    resolvedUsername = resolved.username;
  }

  try {
    const created = await prisma.telegramSender.create({
      data: {
        userId: user.id,
        chatRef,
        senderId,
        username: resolvedUsername,
        name,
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
