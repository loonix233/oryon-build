import { createHmac } from "node:crypto";
import type {
  NotificationChannelResult,
  NotificationEvent,
} from "@/lib/notifications/types";
import {
  allowPrivateNetwork,
  assertSafeRemoteUrl,
} from "@/lib/security/url-safety";

function appBaseUrl(): string {
  const configured = process.env.ORYON_APP_URL?.replace(/\/$/, "");
  if (configured) return configured;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return `http://localhost:${process.env.PORT || 3000}`;
}

export async function sendWebhookNotification(
  url: string,
  secret: string,
  event: NotificationEvent,
): Promise<NotificationChannelResult> {
  if (!url) {
    return { channel: "webhook", ok: false, error: "Falta la URL del webhook." };
  }

  try {
    await assertSafeRemoteUrl(url, { allowLocal: allowPrivateNetwork() });
  } catch (error) {
    return {
      channel: "webhook",
      ok: false,
      error:
        error instanceof Error ? error.message : "La URL del webhook no es segura.",
    };
  }

  const body = JSON.stringify({
    event: event.type,
    title: event.title,
    body: event.body,
    severity: event.severity,
    url: event.url ? `${appBaseUrl()}${event.url}` : null,
    timestamp: new Date().toISOString(),
    data: event.data ?? {},
  });

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "User-Agent": "Oryon-Notifications/1.0",
    "X-Oryon-Event": event.type,
  };
  if (secret) {
    headers["X-Oryon-Signature"] =
      `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
  }

  try {
    const response = await fetch(url, {
      method: "POST",
      headers,
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) {
      const detail = (await response.text().catch(() => "")).slice(0, 200);
      return {
        channel: "webhook",
        ok: false,
        error: `El webhook respondió ${response.status}${detail ? `: ${detail}` : ""}`,
      };
    }
    return { channel: "webhook", ok: true };
  } catch (error) {
    return {
      channel: "webhook",
      ok: false,
      error:
        error instanceof Error
          ? error.message.slice(0, 300)
          : "No se pudo llamar al webhook.",
    };
  }
}
