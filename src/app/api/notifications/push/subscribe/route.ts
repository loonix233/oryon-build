import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { prisma } from "@/lib/db";
import { ensureNotificationSchema } from "@/lib/notifications/schema";

interface SubscriptionBody {
  endpoint?: unknown;
  keys?: { p256dh?: unknown; auth?: unknown };
}

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  let body: SubscriptionBody;
  try {
    body = (await request.json()) as SubscriptionBody;
  } catch {
    return Response.json({ ok: false, error: "JSON no válido." }, { status: 400 });
  }

  const endpoint = text(body.endpoint, 2000);
  const p256dh = text(body.keys?.p256dh, 500);
  const auth = text(body.keys?.auth, 200);

  if (!endpoint.startsWith("https://") || !p256dh || !auth) {
    return Response.json(
      { ok: false, error: "Suscripción push no válida." },
      { status: 400 },
    );
  }

  try {
    await ensureNotificationSchema();
    await prisma.pushSubscription.upsert({
      where: { endpoint },
      create: {
        userId: user.id,
        endpoint,
        p256dh,
        auth,
        userAgent: text(request.headers.get("user-agent"), 300),
      },
      update: {
        userId: user.id,
        p256dh,
        auth,
        userAgent: text(request.headers.get("user-agent"), 300),
      },
    });
    const count = await prisma.pushSubscription.count({
      where: { userId: user.id },
    });
    return Response.json({ ok: true, subscriptions: count });
  } catch {
    return Response.json(
      { ok: false, error: "No se pudo guardar la suscripción push." },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  let body: { endpoint?: unknown } = {};
  try {
    body = (await request.json()) as { endpoint?: unknown };
  } catch {
    body = {};
  }

  const endpoint = text(body.endpoint, 2000);
  if (!endpoint) {
    return Response.json(
      { ok: false, error: "Falta el endpoint de la suscripción." },
      { status: 400 },
    );
  }

  try {
    await ensureNotificationSchema();
    await prisma.pushSubscription.deleteMany({
      where: { userId: user.id, endpoint },
    });
    const count = await prisma.pushSubscription.count({
      where: { userId: user.id },
    });
    return Response.json({ ok: true, subscriptions: count });
  } catch {
    return Response.json(
      { ok: false, error: "No se pudo borrar la suscripción push." },
      { status: 500 },
    );
  }
}
