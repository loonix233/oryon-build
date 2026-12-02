import { getApiUser } from "@/lib/auth/api";
import { buildContactEmail, parseContactPayload } from "@/lib/email/contact";
import { sendEmail } from "@/lib/email/mailer";
import { resolveMailConfig } from "@/lib/email/settings";
import { clearKey, clientKey, takeWindow, tooManyResponse } from "@/lib/rate-limit";
import { NextResponse } from "next/server";

const ONE_HOUR = 60 * 60 * 1000;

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
  const ip = clientKey(request);
  const fromKey = `contact:from:${user?.id ?? ip}`;

  // Tope por IP (3/h) y por remitente (1/h). El segundo evita que una misma
  // cuenta use la web como lanzadera de correo.
  const [byIp, bySender] = await Promise.all([
    takeWindow(`contact:ip:${ip}`, { limit: 3, windowMs: ONE_HOUR }),
    takeWindow(fromKey, { limit: 1, windowMs: ONE_HOUR }),
  ]);

  if (!byIp.allowed || !bySender.allowed) {
    const seconds = Math.max(
      byIp.retryAfterSeconds,
      bySender.retryAfterSeconds,
    );
    const minutes = Math.max(1, Math.ceil(seconds / 60));
    return tooManyResponse(
      seconds,
      `Ya enviaste un mensaje. Espera ${minutes} minuto(s) antes de enviar otro.`,
    );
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
    // Si el envío falla no gastamos la plaza del remitente.
    await clearKey(fromKey);
    const message = error instanceof Error ? error.message : "";
    const planRequired = /planes de pago/i.test(message);
    return NextResponse.json(
      {
        error: planRequired
          ? message
          : "No se pudo enviar el mensaje. Revisa la configuración de correo o inténtalo más tarde.",
      },
      { status: planRequired ? 402 : 500 },
    );
  }
}
