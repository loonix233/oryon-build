import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { generateVAPIDKeys, sendNotification } from "web-push";
import { DEFAULT_CONTACT_RECIPIENT } from "@/lib/email/contact";
import { prisma } from "@/lib/db";
import type { NotificationEvent } from "@/lib/notifications/types";
import { dataDir } from "@/lib/runner/device";

/**
 * Web Push (PWA).
 *
 * Las claves VAPID se toman de `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` en
 * servidores desplegados. En la app de escritorio se generan una vez y se
 * guardan en `%APPDATA%/Oryon/vapid.json` con permisos de propietario.
 */
interface VapidConfig {
  publicKey: string;
  privateKey: string;
  subject: string;
}

let cached: VapidConfig | null | undefined;

function vapidSubject(): string {
  const configured = process.env.VAPID_SUBJECT?.trim();
  if (configured) return configured;
  return `mailto:${DEFAULT_CONTACT_RECIPIENT}`;
}

function vapidPath(): string {
  return path.join(dataDir(), "vapid.json");
}

async function readStoredVapid(): Promise<VapidConfig | null> {
  try {
    const raw = JSON.parse(await readFile(vapidPath(), "utf8")) as Partial<VapidConfig>;
    if (raw.publicKey && raw.privateKey) {
      return {
        publicKey: raw.publicKey,
        privateKey: raw.privateKey,
        subject: raw.subject || vapidSubject(),
      };
    }
  } catch {
    // Todavía no hay claves guardadas.
  }
  return null;
}

export async function vapidConfig(): Promise<VapidConfig | null> {
  if (cached !== undefined) return cached;

  const envPublic = process.env.VAPID_PUBLIC_KEY?.trim();
  const envPrivate = process.env.VAPID_PRIVATE_KEY?.trim();
  if (envPublic && envPrivate) {
    cached = {
      publicKey: envPublic,
      privateKey: envPrivate,
      subject: vapidSubject(),
    };
    return cached;
  }

  const stored = await readStoredVapid();
  if (stored) {
    cached = stored;
    return cached;
  }

  try {
    const keys = generateVAPIDKeys();
    const config: VapidConfig = {
      publicKey: keys.publicKey,
      privateKey: keys.privateKey,
      subject: vapidSubject(),
    };
    await mkdir(dataDir(), { recursive: true });
    await writeFile(vapidPath(), `${JSON.stringify(config, null, 2)}\n`, {
      encoding: "utf8",
      mode: 0o600,
    });
    cached = config;
    return cached;
  } catch {
    // Sin disco escribible ni variables de entorno no hay push. No rompe nada.
    cached = null;
    return null;
  }
}

export async function pushPublicKey(): Promise<string | null> {
  return (await vapidConfig())?.publicKey ?? null;
}

export interface PushResult {
  sent: number;
  failed: number;
  removed: number;
  errors: string[];
}

export async function sendPushToUser(
  userId: string,
  event: NotificationEvent,
): Promise<PushResult> {
  const config = await vapidConfig();
  if (!config) {
    throw new Error(
      "Web Push no está configurado. Define VAPID_PUBLIC_KEY y VAPID_PRIVATE_KEY.",
    );
  }

  const subscriptions = await prisma.pushSubscription.findMany({
    where: { userId },
    select: { id: true, endpoint: true, p256dh: true, auth: true },
  });

  if (subscriptions.length === 0) {
    return { sent: 0, failed: 0, removed: 0, errors: [] };
  }

  const payload = JSON.stringify({
    title: event.title,
    body: event.body,
    url: event.url || "/dashboard",
    tag: event.type,
    severity: event.severity,
    timestamp: Date.now(),
  });

  let sent = 0;
  let failed = 0;
  let removed = 0;
  const errors: string[] = [];

  for (const subscription of subscriptions) {
    try {
      await sendNotification(
        {
          endpoint: subscription.endpoint,
          keys: { p256dh: subscription.p256dh, auth: subscription.auth },
        },
        payload,
        {
          TTL: 60 * 60,
          urgency:
            event.severity === "critical"
              ? "high"
              : event.severity === "warning"
                ? "normal"
                : "low",
          vapidDetails: {
            subject: config.subject,
            publicKey: config.publicKey,
            privateKey: config.privateKey,
          },
        },
      );
      sent += 1;
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) {
        await prisma.pushSubscription
          .delete({ where: { id: subscription.id } })
          .catch(() => undefined);
        removed += 1;
      } else {
        failed += 1;
        const detail =
          error instanceof Error ? error.message : "error desconocido de Web Push";
        if (errors.length < 3) errors.push(detail);
      }
    }
  }

  return { sent, failed, removed, errors };
}
