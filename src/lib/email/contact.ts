/**
 * Formulario de contacto: opciones, validación y composición del correo.
 *
 * Este módulo es puro (sin `node:fs`) para que la interfaz pueda reutilizar las
 * mismas opciones y etiquetas que valida el servidor.
 */

export const DEFAULT_CONTACT_RECIPIENT = "hugo.losilla09@gmail.com";

export const CONTACT_TOPICS = [
  { value: "soporte", label: "Soporte técnico" },
  { value: "telegram", label: "Señales y Telegram" },
  { value: "mt5", label: "Broker / MetaTrader 5" },
  { value: "cuenta", label: "Cuenta y acceso" },
  { value: "facturacion", label: "Facturación" },
  { value: "sugerencia", label: "Idea o sugerencia" },
  { value: "otro", label: "Otro" },
] as const;

export const CONTACT_PRIORITIES = [
  { value: "baja", label: "Puede esperar" },
  { value: "normal", label: "Normal" },
  { value: "alta", label: "Urgente" },
] as const;

export const CONTACT_REPLY_CHANNELS = [
  { value: "email", label: "Por correo" },
  { value: "telegram", label: "Por Telegram" },
  { value: "either", label: "Me da igual" },
] as const;

export type ContactTopic = (typeof CONTACT_TOPICS)[number]["value"];
export type ContactPriority = (typeof CONTACT_PRIORITIES)[number]["value"];
export type ContactReplyChannel =
  (typeof CONTACT_REPLY_CHANNELS)[number]["value"];

export interface ContactPayload {
  name: string;
  email: string;
  company: string;
  phone: string;
  topic: ContactTopic;
  priority: ContactPriority;
  subject: string;
  message: string;
  replyVia: ContactReplyChannel;
  telegram: string;
  consent: boolean;
}

export interface ContactEmailMeta {
  userEmail?: string;
  ip?: string;
  userAgent?: string;
  receivedAt?: Date;
}

export interface BuiltContactEmail {
  to: string;
  subject: string;
  text: string;
  html: string;
  replyTo: string;
}

export type ContactParseResult =
  | { ok: true; value: ContactPayload; spam: boolean }
  | { ok: false; error: string };

const NAME_MAX = 80;
const COMPANY_MAX = 80;
const PHONE_MAX = 30;
const SUBJECT_MAX = 120;
const MESSAGE_MIN = 20;
const MESSAGE_MAX = 3000;

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function option<T extends readonly { value: string }[]>(
  options: T,
  value: string,
): T[number]["value"] | null {
  const match = options.find((item) => item.value === value);
  return match ? (match.value as T[number]["value"]) : null;
}

export function contactTopicLabel(value: string): string {
  return CONTACT_TOPICS.find((item) => item.value === value)?.label ?? "Otro";
}

export function contactPriorityLabel(value: string): string {
  return (
    CONTACT_PRIORITIES.find((item) => item.value === value)?.label ?? "Normal"
  );
}

export function contactReplyLabel(value: string): string {
  return (
    CONTACT_REPLY_CHANNELS.find((item) => item.value === value)?.label ??
    "Por correo"
  );
}

function normalizeTelegram(value: string): string {
  const raw = value.trim();
  const fromLink = raw
    .replace(/^https?:\/\/(?:www\.)?(?:t\.me|telegram\.me)\//i, "")
    .split(/[/?#]/)[0]
    ?.trim();
  return (fromLink || raw).replace(/^@/, "").trim();
}

export function parseContactPayload(body: unknown): ContactParseResult {
  const payload =
    body && typeof body === "object"
      ? (body as Record<string, unknown>)
      : ({} as Record<string, unknown>);

  const name = text(payload.name);
  const email = text(payload.email).toLowerCase();
  const company = text(payload.company);
  const phone = text(payload.phone);
  const rawTopic = text(payload.topic) || "otro";
  const rawPriority = text(payload.priority) || "normal";
  const subject = text(payload.subject);
  const message = text(payload.message);
  const rawReplyVia = text(payload.replyVia) || "email";
  const telegram = normalizeTelegram(text(payload.telegram));
  const consent =
    payload.consent === true ||
    payload.consent === "true" ||
    payload.consent === 1 ||
    payload.consent === "on";

  // Campo señuelo: los bots lo rellenan, las personas no lo ven.
  const spam = Boolean(text(payload.website));

  if (name.length < 2) {
    return { ok: false, error: "Escribe tu nombre (mínimo 2 caracteres)." };
  }
  if (name.length > NAME_MAX) {
    return {
      ok: false,
      error: `El nombre no puede superar ${NAME_MAX} caracteres.`,
    };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 160) {
    return { ok: false, error: "Escribe un correo válido." };
  }
  if (company.length > COMPANY_MAX) {
    return {
      ok: false,
      error: `La empresa no puede superar ${COMPANY_MAX} caracteres.`,
    };
  }
  if (
    phone &&
    (phone.length > PHONE_MAX || !/^[+()\d][\d\s().-]{4,29}$/.test(phone))
  ) {
    return {
      ok: false,
      error: "Revisa el teléfono: usa solo números, espacios, +, ( ) o guiones.",
    };
  }

  const topic = option(CONTACT_TOPICS, rawTopic);
  if (!topic) {
    return { ok: false, error: "Elige un motivo de contacto válido." };
  }

  const priority = option(CONTACT_PRIORITIES, rawPriority);
  if (!priority) {
    return { ok: false, error: "Elige una urgencia válida." };
  }

  if (subject.length < 3) {
    return {
      ok: false,
      error: "Escribe un asunto de al menos 3 caracteres.",
    };
  }
  if (subject.length > SUBJECT_MAX) {
    return {
      ok: false,
      error: `El asunto no puede superar ${SUBJECT_MAX} caracteres.`,
    };
  }
  if (message.length < MESSAGE_MIN) {
    return {
      ok: false,
      error: `El mensaje debe tener al menos ${MESSAGE_MIN} caracteres.`,
    };
  }
  if (message.length > MESSAGE_MAX) {
    return {
      ok: false,
      error: `El mensaje es demasiado largo (máximo ${MESSAGE_MAX} caracteres).`,
    };
  }

  const replyVia = option(CONTACT_REPLY_CHANNELS, rawReplyVia);
  if (!replyVia) {
    return { ok: false, error: "Elige cómo prefieres que te responda." };
  }

  if (telegram && !/^[a-zA-Z0-9_]{3,32}$/.test(telegram)) {
    return {
      ok: false,
      error: "El usuario de Telegram debe tener entre 3 y 32 letras, números o _.",
    };
  }
  if (replyVia === "telegram" && !telegram) {
    return {
      ok: false,
      error: "Escribe tu usuario de Telegram para poder responderte por ahí.",
    };
  }

  if (!consent) {
    return {
      ok: false,
      error: "Marca la casilla de consentimiento para que pueda responderte.",
    };
  }

  return {
    ok: true,
    spam,
    value: {
      name,
      email,
      company,
      phone,
      topic,
      priority,
      subject,
      message,
      replyVia,
      telegram,
      consent,
    },
  };
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function row(label: string, value: string): string {
  if (!value) return "";
  return `<tr><td style="padding:4px 12px 4px 0;color:#6b665c;font-size:12px;white-space:nowrap;vertical-align:top">${escapeHtml(label)}</td><td style="padding:4px 0;color:#17150f;font-size:13px">${escapeHtml(value)}</td></tr>`;
}

export function buildContactEmail(
  payload: ContactPayload,
  meta: ContactEmailMeta = {},
): BuiltContactEmail {
  const topic = contactTopicLabel(payload.topic);
  const priority = contactPriorityLabel(payload.priority);
  const reply = contactReplyLabel(payload.replyVia);
  const receivedAt = (meta.receivedAt ?? new Date()).toISOString();

  const lines = [
    `Nombre: ${payload.name}`,
    `Correo: ${payload.email}`,
    payload.company ? `Empresa: ${payload.company}` : "",
    payload.phone ? `Teléfono: ${payload.phone}` : "",
    `Motivo: ${topic}`,
    `Urgencia: ${priority}`,
    `Asunto: ${payload.subject}`,
    `Responder por: ${reply}`,
    payload.telegram ? `Telegram: @${payload.telegram}` : "",
    `Cuenta Oryon: ${meta.userEmail || "sin sesión"}`,
    `IP: ${meta.ip || "desconocida"}`,
    meta.userAgent ? `Navegador: ${meta.userAgent}` : "",
    `Fecha: ${receivedAt}`,
    "",
    payload.message,
  ].filter((line) => line !== "");

  const html = `
    <div style="font-family:Georgia,'Times New Roman',serif;max-width:640px;color:#17150f">
      <p style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:10px;letter-spacing:.22em;text-transform:uppercase;color:#8a6a2f;margin:0 0 10px">
        nuevo mensaje de contacto
      </p>
      <h2 style="font-size:22px;margin:0 0 18px">${escapeHtml(payload.subject)}</h2>
      <table style="border-collapse:collapse;margin:0 0 18px">
        ${row("Nombre", payload.name)}
        ${row("Correo", payload.email)}
        ${row("Empresa", payload.company)}
        ${row("Teléfono", payload.phone)}
        ${row("Motivo", topic)}
        ${row("Urgencia", priority)}
        ${row("Responder por", reply)}
        ${row("Telegram", payload.telegram ? `@${payload.telegram}` : "")}
        ${row("Cuenta Oryon", meta.userEmail || "sin sesión")}
        ${row("IP", meta.ip || "desconocida")}
        ${meta.userAgent ? row("Navegador", meta.userAgent) : ""}
        ${row("Fecha", receivedAt)}
      </table>
      <div style="border-top:1px solid #e5dfd2;padding-top:18px;font-size:14px;line-height:1.75">
        ${escapeHtml(payload.message).replace(/\r?\n/g, "<br/>")}
      </div>
    </div>
  `.trim();

  return {
    to: DEFAULT_CONTACT_RECIPIENT,
    subject: `[Oryon] ${topic}: ${payload.subject}`,
    text: lines.join("\n"),
    html,
    replyTo: payload.email,
  };
}
