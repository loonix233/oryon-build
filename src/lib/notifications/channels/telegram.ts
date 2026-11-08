import type {
  NotificationChannelResult,
  NotificationEvent,
} from "@/lib/notifications/types";

function appBaseUrl(): string {
  const configured = process.env.ORYON_APP_URL?.replace(/\/$/, "");
  if (configured) return configured;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return `http://localhost:${process.env.PORT || 3000}`;
}

function messageText(event: NotificationEvent): string {
  return [
    event.title,
    "",
    event.body,
    event.url ? `\nAbrir: ${appBaseUrl()}${event.url}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * Intenta primero la Bot API (token propio) y, si no está configurada, la
 * cuenta personal conectada. Sin destino explícito, la cuenta personal manda
 * el aviso a «Mensajes guardados».
 */
export async function sendTelegramNotification(
  target: string,
  event: NotificationEvent,
): Promise<NotificationChannelResult> {
  const text = messageText(event);
  const errors: string[] = [];

  try {
    const bot = await import("@/lib/telegram/bot");
    await bot.sendTelegramBotMessage(target, text);
    return { channel: "telegram", ok: true };
  } catch (error) {
    errors.push(error instanceof Error ? error.message : "Error del bot de Telegram.");
  }

  try {
    const account = await import("@/lib/telegram/client");
    await account.sendTelegramAccountMessage(target, text);
    return { channel: "telegram", ok: true };
  } catch (error) {
    errors.push(
      error instanceof Error ? error.message : "Error de la cuenta de Telegram.",
    );
  }

  return {
    channel: "telegram",
    ok: false,
    error: errors.filter(Boolean).slice(0, 2).join(" · ") || "No se pudo enviar por Telegram.",
  };
}

export async function telegramNotificationReady(): Promise<boolean> {
  try {
    const bot = await import("@/lib/telegram/bot");
    if (await bot.hasTelegramBotToken()) return true;
  } catch {
    // Sin bot configurado se prueba la cuenta personal.
  }

  try {
    const account = await import("@/lib/telegram/client");
    return await account.telegramAccountAvailable();
  } catch {
    return false;
  }
}
