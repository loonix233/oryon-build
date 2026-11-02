import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";
import { ensureTelegramSchema } from "@/lib/telegram/schema";

/** Obtiene la configuración de auto-ejecución de señales de Telegram. */
export async function GET(): Promise<Response> {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  await ensureTelegramSchema();

  const account = await prisma.telegramAccount.findUnique({
    where: { userId: user.id },
    select: {
      autoExecuteEnabled: true,
      autoExecuteMinConfidence: true,
      autoExecuteRiskPct: true,
      autoExecuteMaxPositions: true,
      autoExecuteAllowReal: true,
      status: true,
      username: true,
    },
  });

  if (!account) {
    return Response.json({
      ok: true,
      settings: {
        autoExecuteEnabled: false,
        autoExecuteMinConfidence: 0.5,
        autoExecuteRiskPct: 1,
        autoExecuteMaxPositions: 3,
        autoExecuteAllowReal: false,
        connected: false,
        username: "",
      },
    });
  }

  return Response.json({
    ok: true,
    settings: {
      ...account,
      connected: account.status === "connected",
    },
  });
}

/** Actualiza la configuración de auto-ejecución de señales de Telegram. */
export async function POST(request: Request): Promise<Response> {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  await ensureTelegramSchema();

  const body = (await request.json().catch(() => null)) as {
    autoExecuteEnabled?: unknown;
    autoExecuteMinConfidence?: unknown;
    autoExecuteRiskPct?: unknown;
    autoExecuteMaxPositions?: unknown;
    autoExecuteAllowReal?: unknown;
  } | null;

  if (!body) {
    return Response.json(
      { ok: false, error: "Cuerpo de la petición inválido." },
      { status: 400 },
    );
  }

  const data: Record<string, unknown> = {};

  if (typeof body.autoExecuteEnabled === "boolean") {
    data.autoExecuteEnabled = body.autoExecuteEnabled;
  }

  if (typeof body.autoExecuteMinConfidence === "number") {
    const val = Math.max(0, Math.min(1, body.autoExecuteMinConfidence));
    data.autoExecuteMinConfidence = val;
  }

  if (typeof body.autoExecuteRiskPct === "number") {
    const val = Math.max(0.1, Math.min(10, body.autoExecuteRiskPct));
    data.autoExecuteRiskPct = val;
  }

  if (typeof body.autoExecuteMaxPositions === "number") {
    const val = Math.max(1, Math.min(20, Math.floor(body.autoExecuteMaxPositions)));
    data.autoExecuteMaxPositions = val;
  }

  if (typeof body.autoExecuteAllowReal === "boolean") {
    data.autoExecuteAllowReal = body.autoExecuteAllowReal;
  }

  if (Object.keys(data).length === 0) {
    return Response.json(
      { ok: false, error: "No hay campos válidos para actualizar." },
      { status: 400 },
    );
  }

  const updated = await prisma.telegramAccount.upsert({
    where: { userId: user.id },
    create: { userId: user.id, ...data },
    update: data,
    select: {
      autoExecuteEnabled: true,
      autoExecuteMinConfidence: true,
      autoExecuteRiskPct: true,
      autoExecuteMaxPositions: true,
      autoExecuteAllowReal: true,
      status: true,
      username: true,
    },
  });

  return Response.json({
    ok: true,
    settings: {
      ...updated,
      connected: updated.status === "connected",
    },
  });
}