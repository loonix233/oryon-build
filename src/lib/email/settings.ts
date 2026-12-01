import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { dataDir, isPaired, readRunnerCredentials } from "@/lib/runner/device";
import { isDesktopRuntime } from "@/lib/runtime/desktop";
import { DEFAULT_CONTACT_RECIPIENT } from "./contact";

/**
 * Configuración de correo de salida.
 *
 * En el escritorio no hay `.env`: lo que se configura en la app se guarda en
 * `%APPDATA%/Oryon/mail.json` (permisos de propietario). Las variables de
 * entorno mandan cuando existen, para que el mismo código funcione en Vercel
 * sin tocar la interfaz.
 */
export type MailProvider = "gmail" | "smtp" | "resend" | "none";
export type MailSource = "env" | "file" | "cloud" | "none";
export type MailDelivery = "smtp" | "resend" | "outbox";

export { DEFAULT_CONTACT_RECIPIENT };

export interface StoredMailSettings {
  provider?: Exclude<MailProvider, "none">;
  gmailUser?: string;
  gmailAppPassword?: string;
  smtpHost?: string;
  smtpPort?: number;
  smtpSecure?: boolean;
  smtpUser?: string;
  smtpPass?: string;
  resendKey?: string;
  from?: string;
  recipient?: string;
}

export interface ResolvedMailConfig {
  provider: MailProvider;
  source: MailSource;
  from: string;
  recipient: string;
  gmail?: { user: string; pass: string };
  smtp?: {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    pass: string;
  };
  resendKey?: string;
}

export interface PublicMailSettings {
  provider: MailProvider;
  source: MailSource;
  delivery: MailDelivery;
  /** Cuenta desde la que se envía (sin contraseña). */
  user: string;
  from: string;
  recipient: string;
  hasPassword: boolean;
  /** En el servidor desplegado no hay carpeta de datos escribible. */
  editable: boolean;
}

export function mailSettingsPath(): string {
  return path.join(dataDir(), "mail.json");
}

function clean(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Google muestra la contraseña de aplicación con espacios: sobran. */
export function normalizeAppPassword(value: string): string {
  return value.replace(/\s+/g, "");
}

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

export async function readStoredMailSettings(): Promise<StoredMailSettings> {
  try {
    const raw = await readFile(mailSettingsPath(), "utf8");
    const data = JSON.parse(raw) as unknown;
    return data && typeof data === "object"
      ? (data as StoredMailSettings)
      : {};
  } catch {
    return {};
  }
}

/**
 * Guarda la configuración mezclando con la existente. Un campo de contraseña
 * vacío conserva la que ya estaba, para no obligar a escribirla otra vez al
 * cambiar solo el destinatario o el remitente.
 */
export async function writeStoredMailSettings(
  input: StoredMailSettings,
): Promise<StoredMailSettings> {
  const current = await readStoredMailSettings();
  const next: StoredMailSettings = { ...current };

  if (input.provider) next.provider = input.provider;

  const assign = (
    key: keyof StoredMailSettings,
    value: string | number | boolean | undefined,
  ) => {
    if (value === undefined) return;
    if (typeof value === "string") {
      if (value.trim()) {
        (next as Record<string, unknown>)[key] = value.trim();
      } else {
        delete (next as Record<string, unknown>)[key];
      }
      return;
    }
    (next as Record<string, unknown>)[key] = value;
  };

  assign("gmailUser", input.gmailUser);
  // Nunca se borra una contraseña guardada por dejar el campo vacío.
  if (input.gmailAppPassword?.trim()) {
    next.gmailAppPassword = normalizeAppPassword(input.gmailAppPassword);
  }
  assign("smtpHost", input.smtpHost);
  assign("smtpPort", input.smtpPort);
  assign("smtpSecure", input.smtpSecure);
  assign("smtpUser", input.smtpUser);
  if (input.smtpPass?.trim()) next.smtpPass = input.smtpPass.trim();
  if (input.resendKey?.trim()) next.resendKey = input.resendKey.trim();
  assign("from", input.from);
  assign("recipient", input.recipient);

  await mkdir(dataDir(), { recursive: true });
  await writeFile(mailSettingsPath(), `${JSON.stringify(next, null, 2)}\n`, {
    encoding: "utf8",
    mode: 0o600,
  });

  return next;
}

export async function clearStoredMailSettings(): Promise<void> {
  await rm(mailSettingsPath(), { force: true });
}

function smtpPort(value: unknown, fallback = 465): number {
  const port = Number(value);
  return Number.isFinite(port) && port > 0 && port < 65_536 ? port : fallback;
}

/**
 * Resuelve qué transporte usar. Prioridad: variables de entorno (Vercel o
 * configuración manual) y, si no hay, el archivo local del escritorio.
 */
export async function resolveMailConfig(): Promise<ResolvedMailConfig> {
  const recipient =
    clean(process.env.ORYON_CONTACT_TO) || DEFAULT_CONTACT_RECIPIENT;
  const envFrom = clean(process.env.ORYON_MAIL_FROM);

  // Escritorio: el correo sale siempre por el servidor de Oryon con el token
  // del PC emparejado. Nunca por una cuenta personal guardada en el equipo.
  // Sin emparejar no se envía: se queda en el buzón local.
  if (isDesktopRuntime()) {
    const credentials = await readRunnerCredentials().catch(() => null);
    if (credentials && isPaired(credentials)) {
      return {
        provider: "resend",
        source: "cloud",
        from: "Oryon",
        recipient,
      };
    }
    return { provider: "none", source: "none", from: "", recipient };
  }

  // Resend con dominio propio manda sobre Gmail/SMTP: así el remitente es del
  // dominio de la marca y nunca la cuenta personal de nadie. Hasta que el
  // dominio no esté verificado no se activa (el sandbox de Resend solo entrega
  // al dueño de la cuenta), y entonces Gmail sigue funcionando como hasta hoy.
  const envResend = clean(process.env.RESEND_API_KEY);
  const resendDomainReady =
    envResend.length > 0 &&
    envFrom.length > 0 &&
    !/@resend\.dev\b/i.test(envFrom);
  if (resendDomainReady) {
    return {
      provider: "resend",
      source: "env",
      from: envFrom,
      recipient,
      resendKey: envResend,
    };
  }

  const envGmailUser = clean(process.env.GMAIL_USER);
  const envGmailPass = clean(process.env.GMAIL_APP_PASSWORD);
  if (envGmailUser && envGmailPass) {
    return {
      provider: "gmail",
      source: "env",
      from: envFrom || envGmailUser,
      recipient,
      gmail: { user: envGmailUser, pass: normalizeAppPassword(envGmailPass) },
    };
  }

  const envSmtpHost = clean(process.env.ORYON_SMTP_HOST);
  const envSmtpUser = clean(process.env.ORYON_SMTP_USER);
  const envSmtpPass = clean(process.env.ORYON_SMTP_PASS);
  if (envSmtpHost && envSmtpUser && envSmtpPass) {
    const port = smtpPort(process.env.ORYON_SMTP_PORT);
    return {
      provider: "smtp",
      source: "env",
      from: envFrom || envSmtpUser,
      recipient,
      smtp: {
        host: envSmtpHost,
        port,
        secure:
          process.env.ORYON_SMTP_SECURE !== undefined
            ? process.env.ORYON_SMTP_SECURE === "true"
            : port === 465,
        user: envSmtpUser,
        pass: envSmtpPass,
      },
    };
  }

  if (envResend) {
    return {
      provider: "resend",
      source: "env",
      from: envFrom || "Oryon <onboarding@resend.dev>",
      recipient,
      resendKey: envResend,
    };
  }

  const saved = await readStoredMailSettings();
  const fileRecipient = clean(saved.recipient) || recipient;
  const fileFrom = clean(saved.from);

  const wantsGmail =
    saved.provider === "gmail" ||
    (!saved.provider && Boolean(saved.gmailUser && saved.gmailAppPassword));
  if (wantsGmail && saved.gmailUser && saved.gmailAppPassword) {
    return {
      provider: "gmail",
      source: "file",
      from: fileFrom || saved.gmailUser,
      recipient: fileRecipient,
      gmail: {
        user: saved.gmailUser,
        pass: normalizeAppPassword(saved.gmailAppPassword),
      },
    };
  }

  const wantsSmtp =
    saved.provider === "smtp" ||
    (!saved.provider && Boolean(saved.smtpHost && saved.smtpUser && saved.smtpPass));
  if (wantsSmtp && saved.smtpHost && saved.smtpUser && saved.smtpPass) {
    const port = smtpPort(saved.smtpPort);
    return {
      provider: "smtp",
      source: "file",
      from: fileFrom || saved.smtpUser,
      recipient: fileRecipient,
      smtp: {
        host: saved.smtpHost,
        port,
        secure:
          saved.smtpSecure !== undefined ? saved.smtpSecure : port === 465,
        user: saved.smtpUser,
        pass: saved.smtpPass,
      },
    };
  }

  const wantsResend =
    saved.provider === "resend" || (!saved.provider && Boolean(saved.resendKey));
  if (wantsResend && saved.resendKey) {
    return {
      provider: "resend",
      source: "file",
      from: fileFrom || "Oryon <onboarding@resend.dev>",
      recipient: fileRecipient,
      resendKey: saved.resendKey,
    };
  }

  return {
    provider: "none",
    source: "none",
    from: fileFrom,
    recipient: fileRecipient,
  };
}

export async function publicMailSettings(): Promise<PublicMailSettings> {
  const config = await resolveMailConfig();
  const delivery: MailDelivery =
    config.provider === "resend"
      ? "resend"
      : config.provider === "none"
        ? "outbox"
        : "smtp";

  return {
    provider: config.provider,
    source: config.source,
    delivery,
    user: config.gmail?.user ?? config.smtp?.user ?? "",
    from: config.from,
    recipient: config.recipient,
    hasPassword:
      config.source === "cloud" ||
      Boolean(config.gmail || config.smtp || config.resendKey),
    // En Vercel el sistema de archivos es de solo lectura: allí se usan las
    // variables de entorno del proyecto. En escritorio manda el servidor de
    // Oryon y no se configura nada en el PC.
    editable:
      !isDesktopRuntime() &&
      config.source !== "env" &&
      (Boolean(process.env.ORYON_DATA_DIR) || !process.env.VERCEL),
  };
}
