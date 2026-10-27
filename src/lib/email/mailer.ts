import { appendFile } from "node:fs/promises";
import path from "node:path";
import nodemailer from "nodemailer";

/**
 * Envío de correo con tres modos, en este orden:
 *
 * 1. **SMTP** (Gmail u otro): `GMAIL_USER` + `GMAIL_APP_PASSWORD`, o las
 *    variables `ORYON_SMTP_*`. Es el modo recomendado para uso real.
 * 2. **Resend** si existe `RESEND_API_KEY` (una llamada HTTP).
 * 3. **Buzón local** si no hay nada: el mensaje se imprime en consola y se
 *    añade a `.mail-outbox.jsonl`. El enlace nunca se devuelve a quien pide la
 *    recuperación; solo queda en el servidor.
 */
export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export type EmailDelivery = "smtp" | "resend" | "outbox";

const OUTBOX_FILE = path.join(process.cwd(), ".mail-outbox.jsonl");

interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

function smtpConfig(): SmtpConfig | null {
  const gmailUser = process.env.GMAIL_USER?.trim();
  const gmailPass = process.env.GMAIL_APP_PASSWORD?.trim();

  if (gmailUser && gmailPass) {
    return {
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      user: gmailUser,
      // Google muestra la contraseña de aplicación con espacios; se ignoran.
      pass: gmailPass.replace(/\s+/g, ""),
      from: process.env.ORYON_MAIL_FROM ?? gmailUser,
    };
  }

  const host = process.env.ORYON_SMTP_HOST?.trim();
  const user = process.env.ORYON_SMTP_USER?.trim();
  const pass = process.env.ORYON_SMTP_PASS?.trim();

  if (!host || !user || !pass) return null;

  const port = Number(process.env.ORYON_SMTP_PORT ?? 465);
  const secure =
    process.env.ORYON_SMTP_SECURE !== undefined
      ? process.env.ORYON_SMTP_SECURE === "true"
      : port === 465;

  return {
    host,
    port: Number.isFinite(port) ? port : 465,
    secure,
    user,
    pass,
    from: process.env.ORYON_MAIL_FROM ?? user,
  };
}

export function emailDelivery(): EmailDelivery {
  if (smtpConfig()) return "smtp";
  if (process.env.RESEND_API_KEY) return "resend";
  return "outbox";
}

/** true si los correos salen de verdad; false en el buzón local. */
export function sendsRealEmail(): boolean {
  return emailDelivery() !== "outbox";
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
  const smtp = smtpConfig();

  if (smtp) {
    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: { user: smtp.user, pass: smtp.pass },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });

    await transporter.sendMail({
      from: smtp.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });

    return "smtp";
  }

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

    if (process.env.NODE_ENV !== "production") {
      const data = await response.json().catch(() => null);
      if (data?.id) console.info(`[email] Resend id ${data.id}`);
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

/** Solo para depurar en local; nunca se activa por defecto. */
function debugLink(link: string) {
  if (
    process.env.NODE_ENV !== "production" &&
    process.env.ORYON_DEBUG_MAIL === "true"
  ) {
    console.info(`[email] enlace ${link}`);
  }
}

export async function sendVerificationEmail(input: {
  to: string;
  token: string;
  origin: string;
}): Promise<EmailDelivery> {
  const link = verificationLink(input.origin, input.token);
  debugLink(link);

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
  debugLink(link);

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
