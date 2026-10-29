import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";
import { telegramAvailable, telegramStatus } from "@/lib/telegram/client";
import { ensureTelegramSchema } from "@/lib/telegram/schema";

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

  const [account, senders, signals, runtime] = await Promise.all([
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
  ]);

  return Response.json({
    ok: true,
    available: true,
    connected: runtime.connected,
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
