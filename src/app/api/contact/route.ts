import { getApiUser } from "@/lib/auth/api";
import { buildContactEmail, parseContactPayload } from "@/lib/email/contact";
import { sendEmail } from "@/lib/email/mailer";
import { resolveMailConfig } from "@/lib/email/settings";
import { NextResponse } from "next/server";

const lastSent = new Map<string, number>();
const ONE_HOUR = 60 * 60 * 1000;

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() ?? "unknown";
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON no válido." }, { status: 400 });
  }

  const parsed = parseContactPayload(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  // El campo señuelo solo lo rellenan los bots. Se responde como si todo
  // hubiera ido bien para no darles pistas.
  if (parsed.spam) {
    return NextResponse.json({
      ok: true,
      delivered: true,
      delivery: "ignored",
      message: "Mensaje recibido.",
    });
  }

  const user = await getApiUser().catch(() => null);
  const ip = clientIp(request);
  const key = `${ip}:${user?.id ?? ""}`;
  const now = Date.now();
  const last = lastSent.get(key) ?? 0;

  if (now - last < ONE_HOUR) {
    const remaining = Math.ceil((ONE_HOUR - (now - last)) / 60000);
    return NextResponse.json(
      {
        error: `Ya enviaste un mensaje. Espera ${remaining} minuto(s) antes de enviar otro.`,
      },
      { status: 429 },
    );
  }

  lastSent.set(key, now);

  if (lastSent.size > 1000) {
    const cutoff = now - ONE_HOUR;
    for (const [storedKey, sentAt] of lastSent) {
      if (sentAt < cutoff) lastSent.delete(storedKey);
    }
  }

  try {
    const config = await resolveMailConfig();
    const email = buildContactEmail(parsed.value, {
      userEmail: user?.email ?? "",
      ip,
      userAgent: request.headers.get("user-agent") ?? "",
    });

    const delivery = await sendEmail({
      ...email,
      to: config.recipient,
    });
    const delivered = delivery !== "outbox";

    return NextResponse.json({
      ok: true,
      delivered,
      delivery,
      message: delivered
        ? "Mensaje enviado. Te responderé pronto."
        : "Mensaje guardado, pero el correo saliente aún no está configurado. Actívalo en Cuenta → Correo de salida.",
    });
  } catch (error) {
    console.error("[contact]", error);
    lastSent.delete(key);
    return NextResponse.json(
      {
        error:
          "No se pudo enviar el mensaje. Revisa la configuración de correo o inténtalo más tarde.",
      },
      { status: 500 },
    );
  }
}
