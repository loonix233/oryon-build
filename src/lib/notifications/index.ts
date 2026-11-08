import { logWarn } from "@/lib/observability/logger";
import { sendEmailNotification } from "@/lib/notifications/channels/email";
import { sendTelegramNotification } from "@/lib/notifications/channels/telegram";
import { sendWebhookNotification } from "@/lib/notifications/channels/webhook";
import { sendPushToUser } from "@/lib/notifications/push";
import {
  ensureNotificationSettings,
  isEventEnabled,
} from "@/lib/notifications/settings";
import type {
  NotificationChannel,
  NotificationChannelResult,
  NotificationDispatchResult,
  NotificationEvent,
} from "@/lib/notifications/types";

/**
 * Reparte un aviso por todos los canales activos del usuario.
 *
 * Nunca lanza: un webhook caído o un correo mal configurado no puede romper el
 * ciclo del bot ni una petición de la web.
 */
export async function notifyUser(
  userId: string,
  event: NotificationEvent,
): Promise<NotificationDispatchResult> {
  try {
    const settings = await ensureNotificationSettings(userId);
    if (!isEventEnabled(settings, event.type)) {
      return { event: event.type, enabled: false, results: [] };
    }

    const tasks: Array<Promise<NotificationChannelResult>> = [];

    if (settings.emailEnabled) {
      tasks.push(sendEmailNotification(userId, settings.emailTo, event));
    }
    if (settings.telegramEnabled) {
      tasks.push(sendTelegramNotification(settings.telegramChatId, event));
    }
    if (settings.webhookEnabled) {
      tasks.push(
        sendWebhookNotification(
          settings.webhookUrl,
          settings.webhookSecret,
          event,
        ),
      );
    }
    if (settings.pushEnabled) {
      tasks.push(
        sendPushToUser(userId, event)
          .then((result) => {
            if (result.sent === 0 && result.failed === 0 && result.removed === 0) {
              return {
                channel: "push" as const,
                ok: true,
                skipped: true,
              };
            }
            return {
              channel: "push" as const,
              ok: result.failed === 0,
              error:
                result.failed > 0
                  ? `${result.failed} envío(s) push fallaron.${result.errors.length ? ` ${result.errors.join(" · ")}` : ""}`
                  : undefined,
            };
          })
          .catch((error) => ({
            channel: "push" as const,
            ok: false,
            error: error instanceof Error ? error.message : "Error de Web Push.",
          })),
      );
    }

    const results = await Promise.all(tasks);
    for (const result of results) {
      if (!result.ok && !result.skipped) {
        logWarn("notifications/delivery", {
          userId,
          event: event.type,
          channel: result.channel,
          error: result.error,
        });
      }
    }

    return { event: event.type, enabled: true, results };
  } catch (error) {
    logWarn("notifications/dispatch", {
      userId,
      event: event.type,
      error: error instanceof Error ? error.message : String(error),
    });
    return { event: event.type, enabled: false, results: [] };
  }
}

/** Dispara en segundo plano: los avisos nunca deben bloquear al bot. */
export function fireNotification(userId: string, event: NotificationEvent): void {
  void notifyUser(userId, event).catch(() => undefined);
}

export async function testNotificationChannel(
  userId: string,
  channel: NotificationChannel,
): Promise<NotificationChannelResult> {
  const settings = await ensureNotificationSettings(userId);
  const event: NotificationEvent = {
    type: "bot_stopped",
    title: "Prueba de avisos de Oryon",
    body: "Si ves este mensaje, este canal de avisos funciona correctamente.",
    severity: "info",
    url: "/cuenta",
    data: { test: true },
  };

  switch (channel) {
    case "email":
      return sendEmailNotification(userId, settings.emailTo, event);
    case "telegram":
      return sendTelegramNotification(settings.telegramChatId, event);
    case "webhook":
      return sendWebhookNotification(
        settings.webhookUrl,
        settings.webhookSecret,
        event,
      );
    case "push": {
      const result = await sendPushToUser(userId, event);
      if (result.sent === 0 && result.failed === 0 && result.removed === 0) {
        return {
          channel: "push",
          ok: false,
          error: "Este navegador todavía no está suscrito a las notificaciones.",
        };
      }
      return {
        channel: "push",
        ok: result.failed === 0,
        error:
          result.failed > 0
            ? `${result.failed} envío(s) fallaron.${result.errors.length ? ` ${result.errors.join(" · ")}` : ""}`
            : undefined,
      };
    }
  }
}
