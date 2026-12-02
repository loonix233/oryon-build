import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";
import { MAX_RISK_PCT, MIN_RISK_PCT } from "@/lib/risk/limits";
import { availableEquity } from "@/lib/telegram/account-snapshot";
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
      autoExecuteSizeMode: true,
      autoExecuteLots: true,
      autoExecuteMoney: true,
      autoExecuteMaxPositions: true,
      autoExecuteAllowReal: true,
      autoTakeProfitEnabled: true,
      autoTakeProfitRr: true,
      signalRetentionDays: true,
      status: true,
      username: true,
    },
  });

  if (!account) {
    return Response.json({
      ok: true,
      settings: {
        autoExecuteEnabled: false,
        autoExecuteMinConfidence: 0.7,
        autoExecuteRiskPct: 1,
        autoExecuteSizeMode: "risk",
        autoExecuteLots: 0.01,
        autoExecuteMoney: 50,
        autoExecuteMaxPositions: 3,
        autoExecuteAllowReal: false,
        autoTakeProfitEnabled: false,
        autoTakeProfitRr: 1.5,
        signalRetentionDays: 7,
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
    autoExecuteSizeMode?: unknown;
    autoExecuteLots?: unknown;
    autoExecuteMoney?: unknown;
    autoExecuteMaxPositions?: unknown;
    autoExecuteAllowReal?: unknown;
    autoTakeProfitEnabled?: unknown;
    autoTakeProfitRr?: unknown;
    signalRetentionDays?: unknown;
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
    const val = Math.max(
      MIN_RISK_PCT,
      Math.min(MAX_RISK_PCT, body.autoExecuteRiskPct),
    );
    data.autoExecuteRiskPct = val;
  }

  // Riesgo porcentual, lotes fijos o importe arriesgado hasta el stop.
  if (
    body.autoExecuteSizeMode === "risk" ||
    body.autoExecuteSizeMode === "lots" ||
    body.autoExecuteSizeMode === "money"
  ) {
    data.autoExecuteSizeMode = body.autoExecuteSizeMode;
  }

  if (typeof body.autoExecuteLots === "number") {
    data.autoExecuteLots = Math.max(0.01, Math.min(1000, body.autoExecuteLots));
  }

  if (typeof body.autoExecuteMoney === "number") {
    let value = Math.max(1, Math.min(10_000_000, body.autoExecuteMoney));
    // Nunca más que el saldo: el bróker rechazaría la orden por falta de
    // dinero. Si el puente no responde, se guarda tal cual y la ejecución lo
    // recorta al margen real.
    const equity = await availableEquity();
    if (equity !== null) value = Math.min(value, Math.floor(equity));
    data.autoExecuteMoney = Math.max(1, value);
  }

  if (typeof body.autoExecuteMaxPositions === "number") {
    const val = Math.max(1, Math.min(20, Math.floor(body.autoExecuteMaxPositions)));
    data.autoExecuteMaxPositions = val;
  }

  if (typeof body.autoExecuteAllowReal === "boolean") {
    data.autoExecuteAllowReal = body.autoExecuteAllowReal;
  }

  if (typeof body.autoTakeProfitEnabled === "boolean") {
    data.autoTakeProfitEnabled = body.autoTakeProfitEnabled;
  }

  if (typeof body.autoTakeProfitRr === "number") {
    const val = Math.max(0.1, Math.min(20, body.autoTakeProfitRr));
    data.autoTakeProfitRr = Math.round(val * 100) / 100;
  }

  if (typeof body.signalRetentionDays === "number") {
    // 0 = no borrar nunca; hasta 365 días.
    const val = Math.max(0, Math.min(365, Math.floor(body.signalRetentionDays)));
    data.signalRetentionDays = val;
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
      autoExecuteSizeMode: true,
      autoExecuteLots: true,
      autoExecuteMoney: true,
      autoExecuteMaxPositions: true,
      autoExecuteAllowReal: true,
      autoTakeProfitEnabled: true,
      autoTakeProfitRr: true,
      signalRetentionDays: true,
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