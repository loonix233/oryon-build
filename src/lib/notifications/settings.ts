import { prisma } from "@/lib/db";
import { ensureNotificationSchema } from "@/lib/notifications/schema";
import {
  allowPrivateNetwork,
  assertSafeRemoteUrl,
} from "@/lib/security/url-safety";
import type {
  NotificationEventType,
  NotificationSettingsInput,
  PublicNotificationSettings,
} from "@/lib/notifications/types";

/**
 * Preferencias de avisos.
 *
 * Se crean con valores razonables la primera vez: correo y push activados
 * (si hay configuración), Telegram y webhook apagados hasta que el usuario
 * indique un destino. Los seis tipos de aviso vienen activados.
 */
export async function ensureNotificationSettings(userId: string) {
  await ensureNotificationSchema();
  return prisma.notificationSetting.upsert({
    where: { userId },
    create: { userId },
    update: {},
  });
}

export function isEventEnabled(
  settings: {
    botStopped: boolean;
    botFailed: boolean;
    dailyLoss: boolean;
    runnerDown: boolean;
    signalExecuted: boolean;
    orderRejected: boolean;
    monitorAlert?: boolean;
  },
  type: NotificationEventType,
): boolean {
  switch (type) {
    case "bot_stopped":
      return settings.botStopped;
    case "bot_failed":
      return settings.botFailed;
    case "daily_loss":
      return settings.dailyLoss;
    case "runner_down":
      return settings.runnerDown;
    case "signal_executed":
      return settings.signalExecuted;
    case "order_rejected":
      return settings.orderRejected;
    case "monitor_alert":
      return settings.monitorAlert !== false;
  }
}

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Telegram acepta un ID numérico (incluidos los grupos, que empiezan por
 * `-100`) o un @usuario público.
 */
export function isTelegramTarget(value: string): boolean {
  if (!value) return true;
  return /^(@[A-Za-z][A-Za-z0-9_]{4,31}|-?\d{5,20})$/.test(value);
}

function boolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function updateNotificationSettings(
  userId: string,
  input: NotificationSettingsInput,
): Promise<PublicNotificationSettings> {
  const current = await ensureNotificationSettings(userId);

  const emailTo =
    input.emailTo === undefined ? current.emailTo : normalizeEmail(text(input.emailTo, 160));
  const telegramChatId =
    input.telegramChatId === undefined
      ? current.telegramChatId
      : text(input.telegramChatId, 80);
  const webhookUrl =
    input.webhookUrl === undefined
      ? current.webhookUrl
      : text(input.webhookUrl, 500);

  if (emailTo && !isEmail(emailTo)) {
    throw new Error("El correo de avisos no es válido.");
  }
  if (!isTelegramTarget(telegramChatId)) {
    throw new Error("El destino de Telegram no es válido.");
  }
  if (webhookUrl && !isHttpUrl(webhookUrl)) {
    throw new Error("La URL del webhook debe empezar por http:// o https://.");
  }
  if (webhookUrl) {
    await assertSafeRemoteUrl(webhookUrl, {
      allowLocal: allowPrivateNetwork(),
    });
  }

  // Un secreto vacío conserva el anterior, igual que la contraseña del correo.
  const webhookSecret =
    input.webhookSecret === undefined || !input.webhookSecret.trim()
      ? current.webhookSecret
      : text(input.webhookSecret, 200);

  const row = await prisma.notificationSetting.update({
    where: { userId },
    data: {
      emailEnabled: boolean(input.emailEnabled, current.emailEnabled),
      emailTo,
      telegramEnabled: boolean(input.telegramEnabled, current.telegramEnabled),
      telegramChatId,
      webhookEnabled: boolean(input.webhookEnabled, current.webhookEnabled),
      webhookUrl,
      webhookSecret,
      pushEnabled: boolean(input.pushEnabled, current.pushEnabled),
      botStopped: boolean(input.botStopped, current.botStopped),
      botFailed: boolean(input.botFailed, current.botFailed),
      dailyLoss: boolean(input.dailyLoss, current.dailyLoss),
      runnerDown: boolean(input.runnerDown, current.runnerDown),
      signalExecuted: boolean(input.signalExecuted, current.signalExecuted),
      orderRejected: boolean(input.orderRejected, current.orderRejected),
      monitorAlert: boolean(input.monitorAlert, current.monitorAlert),
    },
  });

  return publicSettings(row);
}

export function publicSettings(row: {
  emailEnabled: boolean;
  emailTo: string;
  telegramEnabled: boolean;
  telegramChatId: string;
  webhookEnabled: boolean;
  webhookUrl: string;
  webhookSecret: string;
  pushEnabled: boolean;
  botStopped: boolean;
  botFailed: boolean;
  dailyLoss: boolean;
  runnerDown: boolean;
  signalExecuted: boolean;
  orderRejected: boolean;
  monitorAlert?: boolean;
}): PublicNotificationSettings {
  return {
    emailEnabled: row.emailEnabled,
    emailTo: row.emailTo,
    telegramEnabled: row.telegramEnabled,
    telegramChatId: row.telegramChatId,
    webhookEnabled: row.webhookEnabled,
    webhookUrl: row.webhookUrl,
    hasWebhookSecret: Boolean(row.webhookSecret),
    pushEnabled: row.pushEnabled,
    botStopped: row.botStopped,
    botFailed: row.botFailed,
    dailyLoss: row.dailyLoss,
    runnerDown: row.runnerDown,
    signalExecuted: row.signalExecuted,
    orderRejected: row.orderRejected,
    monitorAlert: row.monitorAlert !== false,
  };
}
