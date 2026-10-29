import { isAiConfigured, requestAiJson, requestAiVisionJson } from "@/lib/ai/client";
import { prisma } from "@/lib/db";
import { ensureTelegramSchema } from "@/lib/telegram/schema";
import {
  parseAiSignal,
  parseSignalText,
  type ParsedSignal,
} from "@/lib/telegram/parse";

/**
 * Recibe un mensaje ya descargado, aplica los dos filtros y lo guarda.
 *
 * Filtro 1: remitente (y chat) en la lista blanca.
 * Filtro 2: el texto o la imagen se convierte en una orden y se valida.
 *
 * En esta fase no se envía nada al bróker: las órdenes quedan como `parsed`
 * para revisarlas en la bandeja. La ejecución se activa más adelante.
 */
const SYSTEM_PROMPT = `Eres un extractor de órdenes de trading. Recibes un mensaje de un canal de señales.
Devuelve SOLO un objeto JSON con esta forma:
{"action":"open|close|modify|none","symbol":"XAUUSD","side":"buy|sell|","entry":number|null,"sl":number|null,"tp":number|null,"confidence":0..1,"reason":"breve"}
Reglas:
- "none" si el mensaje no es una orden.
- "close" si pide cerrar (symbol vacío = cerrar todo).
- "modify" si solo mueve stop, objetivo o aplica breakeven.
- symbol en mayúsculas, sin sufijos del bróker. Traduce oro→XAUUSD, plata→XAGUSD.
- Precios numéricos sin separadores de miles. Si no aparecen, null.
- "confidence" SIEMPRE un número entre 0 y 1 (nunca texto).
- No inventes datos. Si dudas, baja la confianza.`;

function chatMatches(
  chatRef: string,
  chatId: string,
  chatTitle: string,
): boolean {
  const ref = chatRef.trim();
  if (!ref) return true;

  if (ref.startsWith("@")) {
    return chatTitle.toLowerCase().includes(ref.toLowerCase());
  }
  return ref === chatId;
}

function isOrder(parsed: ParsedSignal): boolean {
  return parsed.action === "open" || parsed.action === "close" || parsed.action === "modify";
}

function rejected(parsed: ParsedSignal): boolean {
  return (
    parsed.action === "open" &&
    parsed.confidence <= 0.4 &&
    Boolean(parsed.reason)
  );
}

export async function ingestSignal(input: {
  userId: string;
  chatId: string;
  chatTitle: string;
  messageId: string;
  senderId: string;
  senderName: string;
  text: string;
  image: Buffer | null;
}): Promise<void> {
  await ensureTelegramSchema();

  const senders = await prisma.telegramSender.findMany({
    where: { userId: input.userId, enabled: true },
  });
  // Sin lista blanca no se lee nada: mejor no llenar la bandeja de ruido.
  if (senders.length === 0) return;

  const allowed = senders.some(
    (sender) =>
      sender.senderId === input.senderId &&
      chatMatches(sender.chatRef, input.chatId, input.chatTitle),
  );
  if (!allowed) return;

  let parsed: ParsedSignal | null = null;
  let aiError = "";

  if (input.text.trim()) {
    parsed = parseSignalText(input.text);

    // Reglas no concluyentes: se pregunta al modelo, que entiende el lenguaje.
    if (!isOrder(parsed) && isAiConfigured()) {
      const result = await requestAiJson(
        SYSTEM_PROMPT,
        `Chat: ${input.chatTitle || input.chatId}\nRemitente: ${input.senderName}\nMensaje:\n${input.text}`,
      );
      if (result.ok) {
        const ai = parseAiSignal(result.data);
        if (ai && ai.confidence >= 0.7) parsed = ai;
      } else {
        aiError = result.error;
      }
    }
  }

  // Imagen: se lee con un modelo de visión. Si no hay, se explica el motivo.
  if (input.image && (!parsed || !isOrder(parsed))) {
    if (!isAiConfigured()) {
      parsed = {
        action: "none",
        symbol: "",
        side: "",
        entry: null,
        sl: null,
        tp: null,
        confidence: 0,
        reason:
          "Es una imagen y no hay modelo de IA configurado para leerla. Añade una clave con visión.",
      };
    } else {
      const dataUrl = `data:image/jpeg;base64,${input.image.toString("base64")}`;
      const result = await requestAiVisionJson(
        SYSTEM_PROMPT,
        `Chat: ${input.chatTitle || input.chatId}\nRemitente: ${input.senderName}\nLee la imagen y extrae la orden, si la hay.`,
        dataUrl,
      );
      if (result.ok) {
        const ai = parseAiSignal(result.data);
        if (ai) parsed = ai;
      } else {
        parsed = {
          action: "none",
          symbol: "",
          side: "",
          entry: null,
          sl: null,
          tp: null,
          confidence: 0,
          reason: result.error,
        };
        aiError = result.error;
      }
    }
  }

  if (!parsed) {
    parsed = {
      action: "none",
      symbol: "",
      side: "",
      entry: null,
      sl: null,
      tp: null,
      confidence: 0,
      reason: aiError || "Mensaje sin texto ni imagen legible.",
    };
  }

  const status = !isOrder(parsed)
    ? "ignored"
    : rejected(parsed)
      ? "rejected"
      : "parsed";

  try {
    await prisma.signal.create({
      data: {
        userId: input.userId,
        chatId: input.chatId,
        chatTitle: input.chatTitle.slice(0, 120),
        messageId: input.messageId,
        senderId: input.senderId,
        senderName: input.senderName.slice(0, 120),
        text: input.text.slice(0, 2000),
        hasPhoto: Boolean(input.image),
        action: parsed.action,
        symbol: parsed.symbol,
        side: parsed.side,
        entry: parsed.entry,
        sl: parsed.sl,
        tp: parsed.tp,
        confidence: parsed.confidence,
        status,
        reason: parsed.reason.slice(0, 300),
      },
    });
  } catch (error) {
    // Mensaje repetido (Telegram puede reenviar el mismo id tras reconectar).
    if ((error as { code?: string }).code !== "P2002") throw error;
  }
}
