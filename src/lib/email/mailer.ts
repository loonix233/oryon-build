import { appendFile } from "node:fs/promises";
import path from "node:path";

/**
 * Envío de correo con dos modos:
 *
 * - **Resend** si existe `RESEND_API_KEY` (una llamada HTTP, sin dependencias).
 * - **Buzón local** si no: el mensaje se imprime en consola y se añade a
 *   `.mail-outbox.jsonl` en la raíz del proyecto. Así se puede probar la
 *   verificación y la recuperación sin contratar nada y sin abrir la puerta a
 *   un proveedor real por accidente.
 */
export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export type EmailDelivery = "resend" | "outbox";

const OUTBOX_FILE = path.join(process.cwd(), ".mail-outbox.jsonl");

export function emailDelivery(): EmailDelivery {
  return process.env.RESEND_API_KEY ? "resend" : "outbox";
}

/**
 * Origen público de la app para construir enlaces. `ORYON_APP_URL` manda
 * (útil detrás de un proxy); si no, se toma el de la petición.
 */
export function appOrigin(request: Request): string {
  const configured = process.env.ORYON_APP_URL?.replace(/\/$/, "");
  if (configured) return configured;

  // `request.url` puede venir normalizada como localhost aunque entres por
  // 127.0.0.1. Las cabeceras conservan el host real, que es el que debe
  // aparecer en el enlace para que se pueda abrir.
  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (host) {
    const proto =
      request.headers.get("x-forwarded-proto") ??
      (process.env.NODE_ENV === "production" ? "https" : "http");
    return `${proto}://${host}`;
  }

  try {
    return new URL(request.url).origin;
  } catch {
    return "http://localhost:3000";
  }
}

export async function sendEmail(message: EmailMessage): Promise<EmailDelivery> {
  if (process.env.RESEND_API_KEY) {
    const from =
      process.env.ORYON_MAIL_FROM ?? "Oryon <onboarding@resend.dev>";

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        html: message.html,
      }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(`Resend respondió ${response.status}: ${detail}`);
    }

    return "resend";
  }

  const record = {
    at: new Date().toISOString(),
    ...message,
  };

  await appendFile(OUTBOX_FILE, `${JSON.stringify(record)}\n`, "utf8");

  console.info(
    [
      "",
      "── correo en modo local ──────────────────────────────",
      `Para:    ${message.to}`,
      `Asunto:  ${message.subject}`,
      message.text,
      `Buzón:   ${OUTBOX_FILE}`,
      "──────────────────────────────────────────────────────",
      "",
    ].join("\n"),
  );

  return "outbox";
}

export function verificationLink(origin: string, token: string): string {
  return `${origin}/verificar?token=${encodeURIComponent(token)}`;
}

export function resetPasswordLink(origin: string, token: string): string {
  return `${origin}/recuperar/${encodeURIComponent(token)}`;
}

export async function sendVerificationEmail(input: {
  to: string;
  token: string;
  origin: string;
}): Promise<EmailDelivery> {
  const link = verificationLink(input.origin, input.token);

  return sendEmail({
    to: input.to,
    subject: "Confirma tu correo en Oryon",
    text: [
      "Confirma tu correo para terminar de configurar tu cuenta de Oryon.",
      "",
      link,
      "",
      "El enlace caduca en 24 horas. Si no has creado esta cuenta, ignora este mensaje.",
    ].join("\n"),
    html: `
      <p>Confirma tu correo para terminar de configurar tu cuenta de Oryon.</p>
      <p><a href="${link}">Verificar mi correo</a></p>
      <p>El enlace caduca en 24 horas. Si no has creado esta cuenta, ignora este mensaje.</p>
    `,
  });
}

export async function sendPasswordResetEmail(input: {
  to: string;
  token: string;
  origin: string;
}): Promise<EmailDelivery> {
  const link = resetPasswordLink(input.origin, input.token);

  return sendEmail({
    to: input.to,
    subject: "Recupera tu contraseña de Oryon",
    text: [
      "Hemos recibido una petición para cambiar la contraseña de tu cuenta.",
      "",
      link,
      "",
      "El enlace caduca en 1 hora y solo puede usarse una vez.",
      "Si no lo has pedido tú, ignora este mensaje: tu contraseña no cambia.",
    ].join("\n"),
    html: `
      <p>Hemos recibido una petición para cambiar la contraseña de tu cuenta.</p>
      <p><a href="${link}">Elegir una nueva contraseña</a></p>
      <p>El enlace caduca en 1 hora y solo puede usarse una vez.
      Si no lo has pedido tú, ignora este mensaje: tu contraseña no cambia.</p>
    `,
  });
}
