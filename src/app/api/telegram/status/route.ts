import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";
import { accountSnapshot } from "@/lib/telegram/account-snapshot";
import {
  hasTelegramSession,
  telegramAvailable,
  telegramStatus,
} from "@/lib/telegram/client";
import { telegramBotStatus } from "@/lib/telegram/bot";
import { ensureTelegramSchema } from "@/lib/telegram/schema";
import { parseSignalText, validatePrices } from "@/lib/telegram/parse";
import { pruneTelegramSignals } from "@/lib/telegram/retention";

/** Estado del apartado de Telegram: cuenta, remitentes y últimas señales. */
export async function GET() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  if (!telegramAvailable()) {
    return Response.json({
      ok: true,
      available: false,
      reason:
        "La conexión de Telegram vive en la app de escritorio, junto a MetaTrader. Aquí verás el estado cuando esté sincronizada.",
      account: null,
      senders: [],
      signals: [],
    });
  }

  await ensureTelegramSchema();
  // Los mensajes viejos desaparecen al abrir el panel, según la retención.
  await pruneTelegramSignals(user.id);

  const [account, senders, rawSignals, runtime, hasUserSession, mt5] =
    await Promise.all([
      prisma.telegramAccount.findUnique({ where: { userId: user.id } }),
      prisma.telegramSender.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "asc" },
      }),
      prisma.signal.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        // Se leen de más para poder reparar y luego quedarse solo con órdenes.
        take: 60,
      }),
      telegramStatus(),
      hasTelegramSession(),
      accountSnapshot(),
    ]);

  // Repara señales antiguas descartadas por un símbolo que ahora sí se
  // reconoce (XAU/USD, GOLD/USD…). Se recalcula al abrir el panel.
  const healed = await Promise.all(
    rawSignals.map(async (signal) => {
      // Las señales viejas marcadas como «error» pasan a «no ejecutada»: el
      // estado habla de la operación, no de un fallo interno.
      if (signal.status === "error") {
        try {
          return await prisma.signal.update({
            where: { id: signal.id, userId: user.id },
            data: {
              status: "rejected",
              reason: signal.reason
                .replace(/^Error al ejecutar:\s*/i, "No ejecutada: ")
                .slice(0, 300),
            },
          });
        } catch {
          return signal;
        }
      }
      if (signal.symbol || signal.action !== "none") return signal;
      if (!signal.reason.startsWith("No se reconoce")) return signal;
      const parsed = parseSignalText(signal.text);
      if (!parsed.symbol) return signal;
      const rejected = Boolean(validatePrices(parsed));
      try {
        return await prisma.signal.update({
          where: { id: signal.id, userId: user.id },
          data: {
            action: parsed.action,
            symbol: parsed.symbol,
            side: parsed.side,
            entry: parsed.entry,
            sl: parsed.sl,
            tp: parsed.tp,
            confidence: parsed.confidence,
            status:
              parsed.action === "none"
                ? signal.status
                : rejected
                  ? "rejected"
                  : "parsed",
            reason: parsed.reason.slice(0, 300),
          },
        });
      } catch {
        return signal;
      }
    }),
  );

  // La bandeja solo muestra operaciones: la charla y las promos se descartan.
  const signals = healed
    .filter(
      (signal) =>
        signal.action === "open" ||
        signal.action === "close" ||
        signal.action === "modify",
    )
    .slice(0, 30);

  const bot = telegramBotStatus();
  const userConnected = runtime.connected;
  // La fila la comparten el bot y la cuenta personal. Mientras la cuenta
  // personal escucha, su estado real es el del runtime.
  const userStatus = userConnected
    ? "connected"
    : account?.mode === "user"
      ? account.status
      : "disconnected";

  return Response.json({
    ok: true,
    available: true,
    connected: userConnected || bot.active,
    userConnected,
    userStatus,
    mode: account?.mode === "bot" ? "bot" : "user",
    hasUserSession,
    retentionDays: account?.signalRetentionDays ?? 0,
    mt5,
    bot: bot.active
      ? {
          active: bot.active,
          username: bot.username || account?.botUsername || "",
          canReadAll: bot.canReadAll,
          lastError: bot.lastError || account?.lastError || "",
          chats: bot.chats,
          senders: bot.senders,
        }
      : null,
    account: account
      ? {
          status: account.status,
          phone: account.phone,
          username: runtime.username || account.username,
          lastError: account.lastError,
          lastSeenAt: account.lastSeenAt,
        }
      : null,
    senders,
    signals,
  });
}
