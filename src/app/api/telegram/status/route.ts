import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";
import {
  hasTelegramSession,
  telegramAvailable,
  telegramStatus,
} from "@/lib/telegram/client";
import { telegramBotStatus } from "@/lib/telegram/bot";
import { ensureTelegramSchema } from "@/lib/telegram/schema";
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

  const [account, senders, signals, runtime, hasUserSession] =
    await Promise.all([
      prisma.telegramAccount.findUnique({ where: { userId: user.id } }),
      prisma.telegramSender.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "asc" },
      }),
      prisma.signal.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      telegramStatus(),
      hasTelegramSession(),
    ]);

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
