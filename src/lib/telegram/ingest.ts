import { isAiConfigured, requestAiJson, requestAiVisionJson } from "@/lib/ai/client";
import { prisma } from "@/lib/db";
import { ensureTelegramSchema } from "@/lib/telegram/schema";
import {
  parseAiSignal,
  parseSignalText,
  type ParsedSignal,
} from "@/lib/telegram/parse";
import { bridgeOrder, bridgeClose, bridgeModify, bridgeAccount, bridgePositions, bridgeSymbol, BridgeError } from "@/lib/live/bridge";

/**
 * Recibe un mensaje ya descargado, aplica los dos filtros y lo guarda.
 *
 * Filtro 1: remitente (y chat) en la lista blanca.
 * Filtro 2: el texto o la imagen se convierte en una orden y se valida.
 *
 * Si el usuario tiene auto-ejecución activada y la confianza supera el umbral,
 * la orden se envía al bróker automáticamente.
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

/** Magic propio para señales de Telegram: distinto del espejo y de los despliegues. */
const TELEGRAM_MAGIC = 770002;

async function getTelegramAccountSettings(userId: string) {
  const account = await prisma.telegramAccount.findUnique({
    where: { userId },
    select: {
      autoExecuteEnabled: true,
      autoExecuteMinConfidence: true,
      autoExecuteRiskPct: true,
      autoExecuteMaxPositions: true,
      autoExecuteAllowReal: true,
    },
  });
  return account ?? {
    autoExecuteEnabled: false,
    autoExecuteMinConfidence: 0.5,
    autoExecuteRiskPct: 1,
    autoExecuteMaxPositions: 3,
    autoExecuteAllowReal: false,
  };
}

async function executeSignalTrade(
  userId: string,
  parsed: ParsedSignal,
  settings: Awaited<ReturnType<typeof getTelegramAccountSettings>>
): Promise<{ ok: boolean; error?: string; ticket?: string }> {
  const { autoExecuteAllowReal, autoExecuteRiskPct, autoExecuteMaxPositions } = settings;

  // Verificar cuenta destino
  const dest = await bridgeAccount();
  if (dest.account.trade_mode !== 0 && !autoExecuteAllowReal) {
    return { ok: false, error: "La cuenta destino es real. Activa 'Permitir cuenta real' en ajustes de Telegram." };
  }

  // Verificar límite de posiciones abiertas con este magic
  const positions = await bridgePositions({ magic: TELEGRAM_MAGIC });
  if (positions.positions.length >= autoExecuteMaxPositions) {
    return { ok: false, error: `Límite de ${autoExecuteMaxPositions} posiciones simultáneas alcanzado.` };
  }

  // Obtener info del símbolo para calcular volumen
  let contractSize = 100_000; // default forex
  try {
    const symbolInfo = await bridgeSymbol(parsed.symbol);
    contractSize = symbolInfo.symbol.contract_size;
  } catch {
    // Usar default si no se puede obtener
  }

  const destEquity = dest.account.equity;
  const price = parsed.entry ?? (parsed.side === "buy" ? (await bridgeSymbol(parsed.symbol)).tick?.ask : (await bridgeSymbol(parsed.symbol)).tick?.bid) ?? 0;
  const sl = parsed.sl ?? 0;

  // Calcular volumen basado en riesgo
  let volume = 0.01;
  if (price > 0 && sl > 0 && destEquity > 0 && contractSize > 0) {
    const distance = Math.abs(price - sl);
    if (distance > 0) {
      volume = Math.floor((destEquity * autoExecuteRiskPct / 100) / (distance * contractSize) * 100) / 100;
    }
  }
  if (volume < 0.01) volume = 0.01;

  // Ejecutar orden
  try {
    const result = await bridgeOrder({
      symbol: parsed.symbol,
      side: parsed.side as "buy" | "sell",
      volume,
      sl: parsed.sl ?? null,
      tp: parsed.tp ?? null,
      magic: TELEGRAM_MAGIC,
      comment: `tg-signal`.slice(0, 31),
      deviation: 30,
    });

    if (!result.ok) {
      return { ok: false, error: result.comment || "Orden rechazada por el bróker" };
    }

    return { ok: true, ticket: result.ticket };
  } catch (error) {
    if (error instanceof BridgeError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: error instanceof Error ? error.message : "Error desconocido al enviar orden" };
  }
}

async function executeSignalClose(
  userId: string,
  parsed: ParsedSignal,
  settings: Awaited<ReturnType<typeof getTelegramAccountSettings>>
): Promise<{ ok: boolean; error?: string }> {
  const { autoExecuteAllowReal } = settings;

  const dest = await bridgeAccount();
  if (dest.account.trade_mode !== 0 && !autoExecuteAllowReal) {
    return { ok: false, error: "La cuenta destino es real. Activa 'Permitir cuenta real' en ajustes de Telegram." };
  }

  try {
    if (parsed.symbol) {
      // Cerrar solo posiciones de ese símbolo con el magic de Telegram
      const positions = await bridgePositions({ magic: TELEGRAM_MAGIC, symbol: parsed.symbol });
      for (const pos of positions.positions) {
        const result = await bridgeClose({ ticket: pos.ticket });
        if (!result.closed[0]?.ok) {
          return { ok: false, error: `Error cerrando ${pos.ticket}: ${result.closed[0]?.comment}` };
        }
      }
    } else {
      // Cerrar todas las posiciones con el magic de Telegram
      const positions = await bridgePositions({ magic: TELEGRAM_MAGIC });
      for (const pos of positions.positions) {
        const result = await bridgeClose({ ticket: pos.ticket });
        if (!result.closed[0]?.ok) {
          return { ok: false, error: `Error cerrando ${pos.ticket}: ${result.closed[0]?.comment}` };
        }
      }
    }
    return { ok: true };
  } catch (error) {
    if (error instanceof BridgeError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: error instanceof Error ? error.message : "Error desconocido al cerrar" };
  }
}

async function executeSignalModify(
  userId: string,
  parsed: ParsedSignal,
  settings: Awaited<ReturnType<typeof getTelegramAccountSettings>>
): Promise<{ ok: boolean; error?: string }> {
  const { autoExecuteAllowReal } = settings;

  const dest = await bridgeAccount();
  if (dest.account.trade_mode !== 0 && !autoExecuteAllowReal) {
    return { ok: false, error: "La cuenta destino es real. Activa 'Permitir cuenta real' en ajustes de Telegram." };
  }

  if (!parsed.symbol) {
    return { ok: false, error: "Se requiere símbolo para modificar" };
  }

  try {
    const positions = await bridgePositions({ magic: TELEGRAM_MAGIC, symbol: parsed.symbol });
    if (positions.positions.length === 0) {
      return { ok: false, error: "No hay posición abierta para ese símbolo" };
    }

    // Modificar la primera posición encontrada (o todas)
    for (const pos of positions.positions) {
      const result = await bridgeModify({
        ticket: pos.ticket,
        sl: parsed.sl ?? null,
        tp: parsed.tp ?? null,
      });
      if (!result.ok) {
        return { ok: false, error: `Error modificando ${pos.ticket}: ${result.comment}` };
      }
    }
    return { ok: true };
  } catch (error) {
    if (error instanceof BridgeError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: error instanceof Error ? error.message : "Error desconocido al modificar" };
  }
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

  // Obtener configuración de auto-ejecución del usuario
  const autoExecSettings = await getTelegramAccountSettings(input.userId);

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

  // Auto-ejecución si está activada y la confianza supera el umbral
  let executionResult: { ok: boolean; error?: string; ticket?: string } | null = null;
  let finalStatus = status;

  if (autoExecSettings.autoExecuteEnabled && isOrder(parsed) && !rejected(parsed)) {
    const meetsThreshold = parsed.confidence >= autoExecSettings.autoExecuteMinConfidence;
    const hasRequiredData = parsed.action === "open" 
      ? (parsed.symbol && parsed.side && parsed.entry !== null)
      : parsed.action === "close"
        ? true // close puede no tener símbolo (cerrar todo)
        : parsed.symbol !== ""; // modify requiere símbolo

    if (meetsThreshold && hasRequiredData) {
      try {
        switch (parsed.action) {
          case "open":
            executionResult = await executeSignalTrade(input.userId, parsed, autoExecSettings);
            break;
          case "close":
            executionResult = await executeSignalClose(input.userId, parsed, autoExecSettings);
            break;
          case "modify":
            executionResult = await executeSignalModify(input.userId, parsed, autoExecSettings);
            break;
        }

        if (executionResult?.ok) {
          finalStatus = "executed";
          parsed.reason = executionResult.ticket 
            ? `Ejecutado automáticamente (ticket: ${executionResult.ticket}). ${parsed.reason}`
            : `Ejecutado automáticamente. ${parsed.reason}`;
        } else {
          finalStatus = "error";
          parsed.reason = `Error en auto-ejecución: ${executionResult?.error}. ${parsed.reason}`;
        }
      } catch (error) {
        finalStatus = "error";
        parsed.reason = `Excepción en auto-ejecución: ${error instanceof Error ? error.message : "desconocido"}. ${parsed.reason}`;
      }
    }
  }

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
        status: finalStatus,
        reason: parsed.reason.slice(0, 300),
      },
    });
  } catch (error) {
    // Mensaje repetido (Telegram puede reenviar el mismo id tras reconectar).
    if ((error as { code?: string }).code !== "P2002") throw error;
  }
}
