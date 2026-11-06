import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";
import {
  addTelegramChannel,
  telegramAvailable,
  telegramConnected,
} from "@/lib/telegram/client";
import { ensureTelegramSchema } from "@/lib/telegram/schema";

/** Canales públicos que se leen «desde fuera» con la cuenta personal. */
export async function GET(): Promise<Response> {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  await ensureTelegramSchema();
  const channels = await prisma.telegramChannel.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "asc" },
  });
  return Response.json({ ok: true, channels });
}

export async function POST(request: Request): Promise<Response> {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  if (!telegramAvailable()) {
    return Response.json(
      { ok: false, error: "Los canales se gestionan en la app de escritorio." },
      { status: 501 },
    );
  }
  if (!telegramConnected()) {
    return Response.json(
      {
        ok: false,
        error:
          "Conecta tu cuenta personal (no un bot) para leer canales desde fuera.",
      },
      { status: 409 },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    ref?: unknown;
  } | null;
  const ref = typeof body?.ref === "string" ? body.ref.trim() : "";

  const result = await addTelegramChannel(user.id, ref);
  if (!result.ok) {
    return Response.json({ ok: false, error: result.error }, { status: 422 });
  }

  return Response.json({ ok: true, channel: result.channel }, { status: 201 });
}
