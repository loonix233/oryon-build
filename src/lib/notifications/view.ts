import { prisma } from "@/lib/db";
import { publicMailSettings } from "@/lib/email/settings";
import { telegramNotificationReady } from "@/lib/notifications/channels/telegram";
import { pushPublicKey } from "@/lib/notifications/push";
import {
  ensureNotificationSettings,
  publicSettings,
} from "@/lib/notifications/settings";
import type { NotificationSettingsView } from "@/lib/notifications/types";

export async function notificationSettingsView(
  userId: string,
): Promise<NotificationSettingsView> {
  const [row, mail, telegramReady, pushKey, subscriptions] = await Promise.all([
    ensureNotificationSettings(userId),
    publicMailSettings(),
    telegramNotificationReady(),
    pushPublicKey(),
    prisma.pushSubscription.count({ where: { userId } }),
  ]);

  return {
    settings: publicSettings(row),
    channels: {
      email: {
        configured: mail.provider !== "none",
        detail:
          mail.provider === "none"
            ? "Configura Gmail, SMTP o Resend en Correo de salida."
            : `${mail.provider} · ${mail.delivery}`,
      },
      telegram: {
        configured: telegramReady,
        detail: telegramReady
          ? "Bot o cuenta personal disponible."
          : "Conecta Telegram o configura un bot.",
      },
      webhook: {
        configured: Boolean(row.webhookUrl),
        detail: row.webhookUrl ? row.webhookUrl : "Sin URL de webhook.",
      },
      push: {
        configured: Boolean(pushKey),
        detail: pushKey
          ? `${subscriptions} navegador(es) suscrito(s).`
          : "Sin claves VAPID en este servidor.",
      },
    },
    pushPublicKey: pushKey,
    pushSubscriptions: subscriptions,
  };
}
