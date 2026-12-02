import { requestAiJson, requestAiVisionJson } from "@/lib/ai/client";
import { resolveAiConfig } from "@/lib/ai/config";
import { prisma } from "@/lib/db";
import { ensureTelegramSchema } from "@/lib/telegram/schema";
import { pruneTelegramSignals } from "@/lib/telegram/retention";
import { senderAllowed } from "@/lib/telegram/match";
import { chatIsMuted } from "@/lib/telegram/mute";
import {
  parseAiSignal,
  parseSignalText,
  type ParsedSignal,
} from "@/lib/telegram/parse";
import { autoTakeProfitPrice } from "@/lib/telegram/take-profit";
import { bridgeOrder, bridgeClose, bridgeModify, bridgeAccount, bridgePositions, bridgeSymbol, BridgeError } from "@/lib/live/bridge";
import { TELEGRAM_MAGIC } from "@/lib/live/magics";
import {
  notifySignalExecuted,
  notifySignalRejected,
} from "@/lib/notifications/events";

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

/**
 * Tamaño elegido a mano para una operación concreta.
 *
 * `lots`: volumen exacto en lotes. `money`: importe que se quiere arriesgar
 * hasta el stop; los lotes se calculan con la distancia entrada-SL.
 */
export type TradeSizing =
  | { mode: "lots"; lots: number }
  | { mode: "money"; money: number };

export interface TradeResult {
  ok: boolean;
  error?: string;
  ticket?: string;
  rejected?: boolean;
  volume?: number;
  /** Take profit realmente usado, incluido el automático si faltaba. */
  tp?: number | null;
}

/** Redondea a la baja al paso de volumen del bróker (0.01, 0.1…). */
export function roundVolume(value: number, step: number): number {
  if (!(value > 0)) return 0;
  const safeStep = step > 0 ? step : 0.01;
  const steps = Math.floor(value / safeStep + 1e-9);
  return Math.round(steps * safeStep * 100) / 100;
}

/** Lotes que corresponden a un importe arriesgado hasta el stop. */
export function lotsForMoney(
  money: number,
  stopDistance: number,
  contractSize: number,
  step: number,
): number {
  if (!(money > 0) || !(stopDistance > 0) || !(contractSize > 0)) return 0;
  return roundVolume(money / (stopDistance * contractSize), step);
}

export async function getTelegramAccountSettings(userId: string) {
  const account = await prisma.telegramAccount.findUnique({
    where: { userId },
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
    },
  });
  return account ?? {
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
  };
}

/** Traduce el modo guardado en los ajustes al tamaño de una operación. */
export function sizingFromSettings(settings: {
  autoExecuteSizeMode?: string;
  autoExecuteLots?: number;
  autoExecuteMoney?: number;
}): TradeSizing | null {
  if (settings.autoExecuteSizeMode === "lots") {
    const lots = Number(settings.autoExecuteLots);
    if (Number.isFinite(lots) && lots > 0) return { mode: "lots", lots };
  }
  if (settings.autoExecuteSizeMode === "money") {
    const money = Number(settings.autoExecuteMoney);
    if (Number.isFinite(money) && money > 0) return { mode: "money", money };
  }
  return null;
}

export async function executeSignalTrade(
  userId: string,
  parsed: ParsedSignal,
  settings: Awaited<ReturnType<typeof getTelegramAccountSettings>>,
  sizing?: TradeSizing | null,
): Promise<TradeResult> {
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

  // Datos del símbolo: contrato, tick actual y distancia mínima de stops.
  let symbolInfo: Awaited<ReturnType<typeof bridgeSymbol>> | null = null;
  try {
    symbolInfo = await bridgeSymbol(parsed.symbol);
  } catch {
    // Sin datos del símbolo se sigue con valores genéricos.
  }

  const contractSize = symbolInfo?.symbol.contract_size ?? 100_000;
  const digits = symbolInfo?.symbol.digits ?? 5;
  const point = symbolInfo?.symbol.point ?? 0;
  const stopsLevel = symbolInfo?.symbol.trade_stops_level ?? 0;
  const minDistance = stopsLevel > 0 && point > 0 ? stopsLevel * point : 0;
  const market =
    parsed.side === "buy" ? symbolInfo?.tick?.ask : symbolInfo?.tick?.bid;

  const factor = 10 ** Math.min(8, Math.max(0, digits));
  const round = (value: number) => Math.round(value * factor) / factor;
  const sl = parsed.sl ?? 0;
  let tp = parsed.tp;

  // Si la señal no trae objetivo, se calcula desde el riesgo (entrada → stop).
  if (tp == null && settings.autoTakeProfitEnabled) {
    const auto = autoTakeProfitPrice(parsed, settings, market ?? parsed.entry ?? 0);
    if (auto !== null) {
      tp = round(auto);
      parsed.tp = tp;
      const rr = Math.min(20, Math.max(0.1, settings.autoTakeProfitRr));
      parsed.reason =
        `TP automático ×${rr} (${tp}). ${parsed.reason}`.trim();
    }
  }

  // El bróker responde «Invalid stops» cuando el stop o el objetivo quedan en
  // el lado contrario al precio actual (señal vieja) o demasiado cerca. Se
  // detecta antes de enviar y se marca como rechazada, no como error.
  if (market && market > 0) {
    const now = round(market);
    if (sl > 0) {
      if (parsed.side === "buy" && sl >= now) {
        return {
          ok: false,
          rejected: true,
          error: `Stop ${sl} por encima del precio actual ${now}: la señal está desactualizada.`,
        };
      }
      if (parsed.side === "sell" && sl <= now) {
        return {
          ok: false,
          rejected: true,
          error: `Stop ${sl} por debajo del precio actual ${now}: la señal está desactualizada.`,
        };
      }
      if (minDistance > 0 && Math.abs(now - sl) < minDistance) {
        return {
          ok: false,
          rejected: true,
          error: `Stop demasiado cerca del precio actual (mínimo ${round(minDistance)}).`,
        };
      }
    }
    if (tp !== null) {
      if (parsed.side === "buy" && tp <= now) {
        return {
          ok: false,
          rejected: true,
          error: `Objetivo ${tp} por debajo del precio actual ${now}: la señal está desactualizada.`,
        };
      }
      if (parsed.side === "sell" && tp >= now) {
        return {
          ok: false,
          rejected: true,
          error: `Objetivo ${tp} por encima del precio actual ${now}: la señal está desactualizada.`,
        };
      }
      if (minDistance > 0 && Math.abs(tp - now) < minDistance) {
        return {
          ok: false,
          rejected: true,
          error: `Objetivo demasiado cerca del precio actual (mínimo ${round(minDistance)}).`,
        };
      }
    }
  }

  const destEquity = dest.account.equity;
  const price = parsed.entry ?? market ?? 0;

  // Volumen: si el usuario eligió lotes o un importe a arriesgar se respeta su
  // elección; si no, se calcula con el % de riesgo de los ajustes.
  const minVolume = symbolInfo?.symbol.volume_min ?? 0.01;
  const maxVolume = symbolInfo?.symbol.volume_max ?? 100;
  const volumeStep = symbolInfo?.symbol.volume_step ?? 0.01;
  // Distancia real hasta el stop desde el precio al que se entrará.
  const stopDistance = Math.abs((market ?? price) - sl);
  let volume = 0;

  if (sizing?.mode === "lots") {
    if (!(sizing.lots > 0)) {
      return { ok: false, rejected: true, error: "El volumen en lotes debe ser mayor que cero." };
    }
    volume = roundVolume(sizing.lots, volumeStep);
    if (!(volume > 0)) {
      return {
        ok: false,
        rejected: true,
        error: `El bróker exige un mínimo de ${minVolume} lotes en ${parsed.symbol}.`,
      };
    }
    if (volume > maxVolume) {
      return {
        ok: false,
        rejected: true,
        error: `El máximo por orden es ${maxVolume} lotes en ${parsed.symbol}.`,
      };
    }
  } else if (sizing?.mode === "money") {
    if (!(sizing.money > 0)) {
      return { ok: false, rejected: true, error: "El importe a arriesgar debe ser mayor que cero." };
    }
    // Sin los datos del símbolo no se sabe cuánto vale un lote: mejor pedir
    // lotes que enviar un volumen calculado con un contrato inventado.
    if (!symbolInfo) {
      return {
        ok: false,
        rejected: true,
        error: "No se pudo leer el contrato del símbolo: elige lotes en vez de dinero.",
      };
    }
    if (!(stopDistance > 0) || !(contractSize > 0)) {
      return {
        ok: false,
        rejected: true,
        error: "La señal no trae un stop válido: elige lotes en vez de dinero.",
      };
    }
    // Nunca se arriesga más de lo que hay en la cuenta: el bróker rechazaría
    // la orden por falta de dinero.
    const budget =
      destEquity > 0 ? Math.min(sizing.money, destEquity) : sizing.money;
    volume = lotsForMoney(budget, stopDistance, contractSize, volumeStep);
    if (!(volume > 0)) {
      return {
        ok: false,
        rejected: true,
        error: `Ese importe no llega al mínimo de ${minVolume} lotes en ${parsed.symbol}.`,
      };
    }
    if (volume > maxVolume) volume = maxVolume;
  } else {
    if (price > 0 && sl > 0 && destEquity > 0 && contractSize > 0) {
      const distance = Math.abs(price - sl);
      if (distance > 0) {
        volume = roundVolume((destEquity * autoExecuteRiskPct) / 100 / (distance * contractSize), volumeStep);
      }
    }
    if (!(volume > 0)) volume = minVolume;
    if (volume < minVolume) volume = minVolume;
    if (volume > maxVolume) volume = maxVolume;
  }

  // El bróker responde «No money» si el volumen no cabe en el margen libre.
  // Se recorta al 90 % del margen disponible; si ni el mínimo cabe, se marca
  // como no ejecutada con un motivo claro en vez de dejar que falle MT5.
  const entryPrice = market ?? price;
  const leverage = dest.account.leverage;
  const freeMargin = dest.account.margin_free;
  if (leverage > 0 && freeMargin > 0 && entryPrice > 0 && contractSize > 0) {
    const marginPerLot = (contractSize * entryPrice) / leverage;
    if (marginPerLot > 0) {
      const affordable = roundVolume((freeMargin * 0.9) / marginPerLot, volumeStep);
      if (affordable < minVolume) {
        return {
          ok: false,
          rejected: true,
          error: "No hay margen libre suficiente para abrir esa operación.",
        };
      }
      if (volume > affordable) {
        if (sizing?.mode === "lots") {
          return {
            ok: false,
            rejected: true,
            error: `Con ${sizing.lots} lotes no hay margen libre suficiente (máximo ${affordable} lotes).`,
          };
        }
        volume = affordable;
      }
    }
  }

  // Ejecutar orden
  try {
    const result = await bridgeOrder({
      symbol: parsed.symbol,
      side: parsed.side as "buy" | "sell",
      volume,
      sl: parsed.sl ?? null,
      tp: tp,
      magic: TELEGRAM_MAGIC,
      comment: `tg-signal`.slice(0, 31),
      deviation: 30,
    });

    if (!result.ok) {
      return { ok: false, error: result.comment || "Orden rechazada por el bróker" };
    }

    return { ok: true, ticket: result.ticket, volume, tp };
  } catch (error) {
    if (error instanceof BridgeError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: error instanceof Error ? error.message : "Error desconocido al enviar orden" };
  }
}

export async function executeSignalClose(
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

export async function executeSignalModify(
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

export interface IngestInput {
  userId: string;
  chatId: string;
  chatTitle: string;
  chatUsername: string;
  messageId: string;
  senderId: string;
  senderName: string;
  text: string;
  image: Buffer | null;
  /** Canal añadido a propósito: entra sin pasar por la lista de remitentes. */
  trusted?: boolean;
}

/**
 * Mensajes que se están procesando ahora mismo.
 *
 * Pueden llegar dos copias del mismo mensaje (bot y cuenta personal, o dos
 * sondeos solapados). El índice único de `Signal` evita el duplicado en la
 * bandeja, pero llega demasiado tarde: antes hay que parsear y, si toca,
 * ejecutar en el bróker. Esta marca corta la segunda copia antes de todo eso.
 */
const inFlightSignals = new Set<string>();

function signalKey(input: IngestInput): string {
  return `${input.userId}|${input.chatId}|${input.messageId}`;
}

/**
 * Punto de entrada único para cualquier mensaje de Telegram.
 *
 * Antes de parsear o ejecutar nada comprueba si ese mensaje ya se procesó. Así
 * el bot y la cuenta personal pueden convivir sin abrir dos operaciones por la
 * misma señal.
 */
export async function ingestSignal(input: IngestInput): Promise<void> {
  await ensureTelegramSchema();

  const key = signalKey(input);
  if (inFlightSignals.has(key)) {
    console.log("[telegram] Mensaje repetido mientras se procesaba; ignorado.");
    return;
  }
  inFlightSignals.add(key);

  try {
    const existing = await prisma.signal
      .findUnique({
        where: {
          userId_chatId_messageId: {
            userId: input.userId,
            chatId: input.chatId,
            messageId: input.messageId,
          },
        },
        select: { id: true },
      })
      .catch(() => null);
    if (existing) {
      console.log("[telegram] Mensaje ya registrado; ignorado.");
      return;
    }

    await ingestSignalOnce(input);
  } finally {
    inFlightSignals.delete(key);
  }
}

async function ingestSignalOnce(input: IngestInput): Promise<void> {
  // Aprovecha cada mensaje nuevo para tirar los que ya caducaron.
  await pruneTelegramSignals(input.userId);

  // Silenciar manda: un grupo o canal apagado en el panel no se procesa ni
  // ejecuta, aunque el mensaje llegue por el bot o coincida con la lista
  // blanca de remitentes.
  if (await chatIsMuted(input.userId, input.chatId)) {
    console.log("[telegram] Chat silenciado; mensaje ignorado.");
    return;
  }

  if (!input.trusted) {
    // Solo se leen los remitentes de la lista blanca. Sin lista no entra nada:
    // mejor no llenar la bandeja con el resto de conversaciones.
    const senders = await prisma.telegramSender.findMany({
      where: { userId: input.userId, enabled: true },
    });
    if (senders.length === 0) {
      console.log("[telegram] ⚠️ Sin remitentes en la lista blanca; mensaje ignorado.");
      return;
    }

    const allowed = senders.some((sender) =>
      senderAllowed(sender, {
        senderId: input.senderId,
        chatId: input.chatId,
        chatTitle: input.chatTitle,
        chatUsername: input.chatUsername,
      }),
    );
    if (!allowed) {
      console.log("[telegram] Mensaje fuera de la lista blanca; ignorado.");
      return;
    }

    console.log("[telegram] ✅ Mensaje aceptado por la lista blanca");
  }

  // Obtener configuración de auto-ejecución del usuario
  // La fila única de Signal actúa como cerrojo distribuido antes de parsear o
  // ejecutar: dos instancias no pueden procesar el mismo mensaje a la vez.
  let signalId: string;
  try {
    const placeholder = await prisma.signal.create({
      data: {
        userId: input.userId,
        chatId: input.chatId,
        chatTitle: input.chatTitle.slice(0, 120),
        messageId: input.messageId,
        senderId: input.senderId,
        senderName: input.senderName.slice(0, 120),
        text: input.text.slice(0, 2000),
        hasPhoto: Boolean(input.image),
        status: "received",
      },
      select: { id: true },
    });
    signalId = placeholder.id;
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") return;
    throw error;
  }

  const autoExecSettings = await getTelegramAccountSettings(input.userId);
  const aiConfig = await resolveAiConfig(input.userId);

  let parsed: ParsedSignal | null = null;
  let aiError = "";

  if (input.text.trim()) {
    parsed = parseSignalText(input.text);

    // Reglas no concluyentes: se pregunta al modelo, que entiende el lenguaje.
    if (!isOrder(parsed) && aiConfig.configured) {
      const result = await requestAiJson(
        SYSTEM_PROMPT,
        `Chat: ${input.chatTitle || input.chatId}\nRemitente: ${input.senderName}\nMensaje:\n${input.text}`,
        0.2,
        aiConfig,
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
    if (!aiConfig.configured) {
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
        0.1,
        aiConfig,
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

  console.log("[telegram] 📝 Señal parseada:", {
    action: parsed.action,
    symbol: parsed.symbol,
    side: parsed.side,
    entry: parsed.entry,
    sl: parsed.sl,
    tp: parsed.tp,
    confidence: parsed.confidence,
    reason: parsed.reason,
  });

  const status = !isOrder(parsed)
    ? "ignored"
    : rejected(parsed)
      ? "rejected"
      : "parsed";

  // Auto-ejecución si está activada y la confianza supera el umbral
  let executionResult: {
    ok: boolean;
    error?: string;
    ticket?: string;
    rejected?: boolean;
  } | null = null;
  let finalStatus = status;

  if (autoExecSettings.autoExecuteEnabled && isOrder(parsed) && !rejected(parsed)) {
    console.log("[telegram] 🤖 Auto-ejecución ACTIVADA, comprobando umbral...", {
      enabled: autoExecSettings.autoExecuteEnabled,
      minConfidence: autoExecSettings.autoExecuteMinConfidence,
      parsedConfidence: parsed.confidence,
      meetsThreshold: parsed.confidence >= autoExecSettings.autoExecuteMinConfidence,
    });
    const meetsThreshold = parsed.confidence >= autoExecSettings.autoExecuteMinConfidence;
    const hasRequiredData = parsed.action === "open"
      ? Boolean(parsed.symbol && parsed.side)
      : parsed.action === "close"
        ? true // close puede no tener símbolo (cerrar todo)
        : parsed.symbol !== ""; // modify requiere símbolo

    if (meetsThreshold && hasRequiredData) {
      try {
        switch (parsed.action) {
          case "open":
            executionResult = await executeSignalTrade(
              input.userId,
              parsed,
              autoExecSettings,
              sizingFromSettings(autoExecSettings),
            );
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
          console.log("[telegram] ✅ Auto-ejecución EXITOSA:", { action: parsed.action, symbol: parsed.symbol, ticket: executionResult.ticket });
        } else {
          // «No ejecutada» cubre también los fallos de red o del bróker: la
          // bandeja habla de la operación, no de un error interno.
          finalStatus = "rejected";
          parsed.reason = executionResult?.error
            ? `No ejecutada: ${executionResult.error}. ${parsed.reason}`
            : `No ejecutada: motivo desconocido. ${parsed.reason}`;
          console.log("[telegram] ❌ Auto-ejecución FALLÓ:", { action: parsed.action, symbol: parsed.symbol, error: executionResult?.error, rejected: executionResult?.rejected });
        }
      } catch (error) {
        finalStatus = "rejected";
        parsed.reason = `No ejecutada: ${error instanceof Error ? error.message : "desconocido"}. ${parsed.reason}`;
        console.log("[telegram] 💥 Auto-ejecución EXCEPCIÓN:", { action: parsed.action, symbol: parsed.symbol, error: error instanceof Error ? error.message : "desconocido" });
      }
    } else {
      console.log("[telegram] ⏭️ Auto-ejecución NO ejecutada:", {
        meetsThreshold,
        hasRequiredData,
        autoExecuteEnabled: autoExecSettings.autoExecuteEnabled,
        minConfidence: autoExecSettings.autoExecuteMinConfidence,
        parsedConfidence: parsed.confidence,
      });
    }
  }

  let created = true;
  try {
    await prisma.signal.update({
      where: { id: signalId },
      data: {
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
  } catch {
    created = false;
  }

  if (!created || !executionResult) return;

  if (executionResult.ok) {
    notifySignalExecuted({
      userId: input.userId,
      chatTitle: input.chatTitle,
      action: parsed.action,
      symbol: parsed.symbol,
      side: parsed.side,
      ticket: executionResult.ticket,
      reason: parsed.reason,
    });
  } else {
    notifySignalRejected({
      userId: input.userId,
      chatTitle: input.chatTitle,
      action: parsed.action,
      symbol: parsed.symbol,
      error: executionResult.error || "Orden rechazada.",
    });
  }
}
