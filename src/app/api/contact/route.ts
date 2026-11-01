import { getApiUser } from "@/lib/auth/api";
import { sendEmail } from "@/lib/email/mailer";
import { NextResponse } from "next/server";

/**
 * Rate limiter en memoria: 1 mensaje por hora por clave (IP o usuario).
 * En Vercel (serverless) el estado no persiste entre instancias, pero
 * sirve como protecciÃƒÂ³n bÃƒÂ¡sica.
 */
const lastSent = new Map<string, number>();
const ONE_HOUR = 60 * 60 * 1000;

function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() ?? "unknown";
  const user = request.headers.get("x-oryon-user") ?? "";
  return `${ip}:${user}`;
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON no vÃƒÂ¡lido." }, { status: 400 });
  }

  const payload = body as {
    name?: unknown;
    email?: unknown;
    message?: unknown;
  };

  const name = typeof payload.name === "string" ? payload.name.trim() : "";
  const email = typeof payload.email === "string" ? payload.email.trim() : "";
  const message = typeof payload.message === "string" ? payload.message.trim() : "";

  if (!name || name.length < 2) {
    return NextResponse.json(
      { error: "Escribe tu nombre." },
      { status: 400 },
    );
  }
  if (!email || !email.includes("@")) {
    return NextResponse.json(
      { error: "Escribe un correo vÃƒÂ¡lido." },
      { status: 400 },
    );
  }
  if (!message || message.length < 10) {
    return NextResponse.json(
      { error: "El mensaje debe tener al menos 10 caracteres." },
      { status: 400 },
    );
  }
  if (message.length > 2000) {
    return NextResponse.json(
      { error: "El mensaje es demasiado largo (mÃƒÂ¡ximo 2000 caracteres)." },
      { status: 400 },
    );
  }

  const key = clientKey(request);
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

  // Limpieza periÃƒÂ³dica para no crecer indefinidamente.
  if (lastSent.size > 1000) {
    const cutoff = now - ONE_HOUR;
    for (const [k, v] of lastSent) {
      if (v < cutoff) lastSent.delete(k);
    }
  }

  const user = await getApiUser().catch(() => null);
  const userEmail = user?.email ?? email;

  try {
    await sendEmail({
      to: "hugo.losilla09@gmail.com",
      subject: `[Oryon Contacto] ${name} <${email}>`,
      text: [
        `Nombre: ${name}`,
        `Correo: ${email}`,
        `Usuario: ${userEmail}`,
        `Fecha: ${new Date().toISOString()}`,
        "",
        message,
      ].join("\n"),
      html: `<p><strong>Nombre:</strong> ${name}</p><p><strong>Correo:</strong> ${email}</p><p><strong>Usuario:</strong> ${userEmail}</p><p><strong>Fecha:</strong> ${new Date().toISOString()}</p><hr/><p>${message.replace(/\n/g, "<br/>")}</p>`,
    });
  } catch (error) {
    console.error("[contact]", error);
    // Revertir el rate limit si el envÃƒÂ­o falla.
    lastSent.delete(key);
    return NextResponse.json(
      { error: "No se pudo enviar el mensaje. IntÃƒÂ©ntalo mÃƒÂ¡s tarde." },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, message: "Mensaje enviado. Te respondere pronto." });
}