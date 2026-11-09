import { createHash } from "node:crypto";
import { hashToken } from "@/lib/integrations/store";
import { parseTradingViewAlert } from "@/lib/integrations/tradingview";
import { prisma } from "@/lib/db";
import { ensureTradingFeatureSchema } from "@/lib/persistence/feature-schema";
import { limitIpAction } from "@/lib/rate-limit";

export const maxDuration = 30;

function messageId(raw: string): string {
  const bucket = Math.floor(Date.now() / 60_000);
  return createHash("sha256")
    .update(`${bucket}:${raw}`)
    .digest("hex")
    .slice(0, 32);
}

/**
 * Webhook público de TradingView.
 *
 * El token identifica la conexión, no al usuario. La alerta se guarda como
 * señal para revisión; no ejecuta órdenes por sí sola.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  const limited = await limitIpAction(
    request,
    "tradingview-webhook",
    60,
    60_000,
    "Demasiadas alertas seguidas. Espera un minuto.",
  );
  if (limited) return limited;

  const { token } = await context.params;
  if (!token || token.length < 20) {
    return Response.json(
      { ok: false, error: "Token no válido." },
      { status: 401 },
    );
  }

  await ensureTradingFeatureSchema();
  const integration = await prisma.integration.findFirst({
    where: {
      kind: "tradingview",
      tokenHash: hashToken(token),
      enabled: true,
    },
  });
  if (!integration) {
    return Response.json(
      { ok: false, error: "Webhook no encontrado o desactivado." },
      { status: 404 },
    );
  }

  const raw = (await request.text()).trim();
  if (!raw || raw.length > 8_000) {
    return Response.json(
      { ok: false, error: "Cuerpo vacío o demasiado grande." },
      { status: 400 },
    );
  }

  const alert = parseTradingViewAlert(raw);
  if (!alert) {
    await prisma.integration.update({
      where: { id: integration.id },
      data: {
        lastError: "Alerta no reconocida.",
        lastCheckedAt: new Date(),
      },
    });
    return Response.json(
      {
        ok: false,
        error:
          "No se pudo interpretar la alerta. Envía JSON con symbol y side, o un texto como «BUY EURUSD @ 1.0850 SL 1.0800».",
      },
      { status: 422 },
    );
  }

  try {
    const signal = await prisma.signal.create({
      data: {
        userId: integration.userId,
        chatId: "tradingview",
        chatTitle: "TradingView",
        messageId: messageId(raw),
        senderId: integration.id,
        senderName: "TradingView",
        text: alert.text,
        hasPhoto: false,
        action: alert.action,
        symbol: alert.symbol,
        side: alert.side,
        entry: alert.entry,
        sl: alert.sl,
        tp: alert.tp,
        confidence: 0.5,
        status: "parsed",
        reason: "Webhook de TradingView",
      },
      select: { id: true },
    });

    await prisma.integration.update({
      where: { id: integration.id },
      data: {
        status: "connected",
        lastEventAt: new Date(),
        lastCheckedAt: new Date(),
        lastError: "",
        eventCount: { increment: 1 },
      },
    });

    return Response.json({ ok: true, signalId: signal.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/unique|constraint/i.test(message)) {
      return Response.json({ ok: true, duplicate: true });
    }
    return Response.json(
      { ok: false, error: "No se pudo guardar la alerta." },
      { status: 500 },
    );
  }
}
