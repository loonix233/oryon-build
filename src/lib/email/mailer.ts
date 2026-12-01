import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import nodemailer from "nodemailer";
import {
  dataDir,
  DEFAULT_RUNNER_URL,
  isPaired,
  readRunnerCredentials,
} from "@/lib/runner/device";
import { resolveMailConfig, type MailDelivery } from "./settings";

/**
 * Envío de correo con tres modos, en este orden:
 *
 * 1. **SMTP** (Gmail u otro): `GMAIL_USER` + `GMAIL_APP_PASSWORD`, las
 *    variables `ORYON_SMTP_*` o lo guardado en `mail.json` desde la app. Es el
 *    modo recomendado para uso real.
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
  /** Responde directamente al remitente del formulario. */
  replyTo?: string;
}

export type EmailDelivery = MailDelivery;

const OUTBOX_FILE = process.env.ORYON_MAIL_OUTBOX?.trim()
  ? path.resolve(process.env.ORYON_MAIL_OUTBOX.trim())
  : path.join(dataDir(), "mail-outbox.jsonl");

/**
 * Cabecera `From` alineada con la cuenta autenticada.
 *
 * Gmail (y la mayoría de SMTP) firma con el dominio de la cuenta: si el `From`
 * lleva otra dirección, SPF/DMARC fallan y el correo acaba en spam o se
 * reescribe. Se conserva el nombre visible ("Oryon") y se usa siempre la
 * dirección real desde la que se envía.
 */
export function formatFrom(
  configured: string,
  account: string,
  fallbackName = "Oryon",
): string {
  const address = account.trim();
  if (!address) return configured.trim();

  const match = /^\s*"?([^"<]+?)"?\s*</.exec(configured ?? "");
  const name = match?.[1]?.trim();
  const display = name && !name.includes("@") ? name : fallbackName;

  return `"${display}" <${address}>`;
}

/**
 * DKIM propio opcional para SMTP: si el dominio está verificado en el DNS,
 * firmar los mensajes mejora mucho la entrega en bandeja.
 */
function dkimOptions():
  | { domainName: string; keySelector: string; privateKey: string }
  | undefined {
  const domainName = process.env.ORYON_DKIM_DOMAIN?.trim();
  const privateKey = process.env.ORYON_DKIM_PRIVATE_KEY?.replace(
    /\\n/g,
    "\n",
  ).trim();
  if (!domainName || !privateKey) return undefined;
  return {
    domainName,
    keySelector: process.env.ORYON_DKIM_SELECTOR?.trim() || "oryon",
    privateKey,
  };
}

export async function emailDelivery(): Promise<EmailDelivery> {
  const config = await resolveMailConfig();
  if (config.provider === "none") return "outbox";
  return config.provider === "resend" ? "resend" : "smtp";
}

/** true si los correos salen de verdad; false en el buzón local. */
export async function sendsRealEmail(): Promise<boolean> {
  return (await emailDelivery()) !== "outbox";
}

/**
 * Origen público de la app para construir enlaces.
 *
 * `NEXT_PUBLIC_APP_URL` es el dominio canónico (oryonai.es) y manda siempre:
 * así un pago hecho desde el alias de Vercel vuelve al dominio bueno y no a
 * `*.vercel.app`. Después `ORYON_APP_URL` (lo usa la app de escritorio con
 * 127.0.0.1) y, si no hay nada, el host de la petición.
 */
export function appOrigin(request: Request): string {
  const configured = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.ORYON_APP_URL ||
    ""
  ).replace(/\/$/, "");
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

/**
 * Envía el mensaje por el servidor de Oryon con el token del PC emparejado.
 * La app no necesita ninguna clave de correo ni usa la cuenta del usuario.
 */
async function sendViaOryon(message: EmailMessage): Promise<EmailDelivery> {
  const credentials = await readRunnerCredentials();
  if (!isPaired(credentials)) {
    throw new Error(
      "Este PC no está emparejado con tu cuenta de Oryon. Empareja el PC para enviar correos.",
    );
  }

  const base = credentials.url.endsWith(".vercel.app")
    ? DEFAULT_RUNNER_URL
    : credentials.url;

  let response: Response;
  try {
    response = await fetch(`${base}/api/mail/relay`, {
      method: "POST",
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
      headers: {
        Authorization: `Bearer ${credentials.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        to: message.to,
        subject: message.subject,
        text: message.text,
        html: message.html,
        replyTo: message.replyTo ?? "",
      }),
    });
  } catch {
    throw new Error(
      "No se pudo contactar con el servidor de correo de Oryon. Comprueba la conexión.",
    );
  }

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(
      payload?.error ??
        `El servidor de correo de Oryon respondió HTTP ${response.status}.`,
    );
  }

  return "resend";
}

export async function sendEmail(message: EmailMessage): Promise<EmailDelivery> {
  const config = await resolveMailConfig();

  if (config.source === "cloud") {
    return sendViaOryon(message);
  }

  if (config.gmail) {
    const from = formatFrom(config.from, config.gmail.user);
    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user: config.gmail.user, pass: config.gmail.pass },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });

    await transporter.sendMail({
      from,
      to: message.to,
      replyTo: message.replyTo ?? from,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });

    return "smtp";
  }

  if (config.smtp) {
    const from = formatFrom(config.from, config.smtp.user);
    const transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.secure,
      auth: { user: config.smtp.user, pass: config.smtp.pass },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
      ...(dkimOptions() ? { dkim: dkimOptions() } : {}),
    });

    await transporter.sendMail({
      from,
      to: message.to,
      replyTo: message.replyTo ?? from,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });

    return "smtp";
  }

  if (config.provider === "resend" && config.resendKey) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: config.from || "Oryon <onboarding@resend.dev>",
        to: [message.to],
        subject: message.subject,
        text: message.text,
        html: message.html,
        ...(message.replyTo ? { reply_to: message.replyTo } : {}),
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

  if (process.env.VERCEL) {
    throw new Error(
      "No hay proveedor de correo configurado en producción. El mensaje no se ha enviado.",
    );
  }

  await mkdir(path.dirname(OUTBOX_FILE), { recursive: true });
  await appendFile(OUTBOX_FILE, `${JSON.stringify(record)}\n`, {
    encoding: "utf8",
    mode: 0o600,
  });

  console.info(
    [
      "",
      "── correo en modo local ──────────────────────────────",
      // El destinatario y el asunto son datos personales: no se imprimen.
      // El cuerpo puede contener enlaces con tokens de un solo uso y tampoco
      // se imprime. Queda en el buzón local (o sale por SMTP/Resend).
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
