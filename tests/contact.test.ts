import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  buildContactEmail,
  escapeHtml,
  parseContactPayload,
} from "@/lib/email/contact";
import {
  resolveMailConfig,
  writeStoredMailSettings,
} from "@/lib/email/settings";

const BASE = {
  name: "Hugo Losilla",
  email: "Hugo@Example.com",
  company: "Oryon",
  phone: "+34 600 123 456",
  topic: "telegram",
  priority: "alta",
  subject: "No llegan las señales",
  message: "Desde ayer no aparecen las señales nuevas en la bandeja del panel.",
  replyVia: "telegram",
  telegram: "@hugo_losilla",
  consent: true,
  website: "",
};

describe("formulario de contacto", () => {
  it("acepta un mensaje completo y normaliza los campos", () => {
    const result = parseContactPayload(BASE);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.spam).toBe(false);
    expect(result.value.email).toBe("hugo@example.com");
    expect(result.value.telegram).toBe("hugo_losilla");
    expect(result.value.topic).toBe("telegram");
    expect(result.value.priority).toBe("alta");
  });

  it("normaliza un enlace de Telegram", () => {
    const result = parseContactPayload({
      ...BASE,
      telegram: "https://t.me/hugo_losilla?text=hola",
    });

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.telegram).toBe("hugo_losilla");
  });

  it("exige el consentimiento", () => {
    const result = parseContactPayload({ ...BASE, consent: false });
    expect(result).toEqual({
      ok: false,
      error: "Marca la casilla de consentimiento para que pueda responderte.",
    });
  });

  it("rechaza mensajes demasiado cortos", () => {
    const result = parseContactPayload({ ...BASE, message: "corto" });
    expect(result.ok).toBe(false);
  });

  it("rechaza motivos desconocidos", () => {
    const result = parseContactPayload({ ...BASE, topic: "inventado" });
    expect(result.ok).toBe(false);
  });

  it("marca como spam el campo señuelo sin revelarlo", () => {
    const result = parseContactPayload({ ...BASE, website: "spam" });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.spam).toBe(true);
  });

  it("escapa el HTML del correo y responde al remitente", () => {
    const parsed = parseContactPayload({
      ...BASE,
      name: '<script>alert("x")</script>',
      message: "Hola <b>mundo</b> & <img src=x onerror=alert(1)>",
    });

    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const email = buildContactEmail(parsed.value, {
      userEmail: "cuenta@oryon.test",
    });

    expect(email.replyTo).toBe("hugo@example.com");
    expect(email.subject).toContain("Señales y Telegram");
    expect(email.html).not.toContain("<script>");
    expect(email.html).toContain("&lt;script&gt;");
    expect(email.html).toContain("&lt;img");
    expect(email.text).toContain("Hola <b>mundo</b> &");
  });

  it("escapeHtml cubre los caracteres peligrosos", () => {
    expect(escapeHtml(`<&>"'`)).toBe("&lt;&amp;&gt;&quot;&#39;");
  });
});

describe("configuración de correo local", () => {
  const KEYS = [
    "ORYON_DATA_DIR",
    "GMAIL_USER",
    "GMAIL_APP_PASSWORD",
    "ORYON_SMTP_HOST",
    "ORYON_SMTP_USER",
    "ORYON_SMTP_PASS",
    "RESEND_API_KEY",
    "ORYON_CONTACT_TO",
    "ORYON_MAIL_FROM",
  ] as const;
  const saved: Partial<Record<(typeof KEYS)[number], string>> = {};
  let dir = "";

  beforeEach(async () => {
    for (const key of KEYS) {
      saved[key] = process.env[key];
      delete process.env[key];
    }

    dir = await mkdtemp(path.join(os.tmpdir(), "oryon-mail-"));
    process.env.ORYON_DATA_DIR = dir;
  });

  afterEach(async () => {
    for (const key of KEYS) {
      if (saved[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = saved[key];
      }
    }
    await rm(dir, { recursive: true, force: true });
  });

  it("lee Gmail desde mail.json y quita los espacios de la contraseña", async () => {
    await writeStoredMailSettings({
      provider: "gmail",
      gmailUser: "envio@oryon.test",
      gmailAppPassword: "abcd efgh ijkl mnop",
      recipient: "destino@oryon.test",
    });

    const config = await resolveMailConfig();
    expect(config.provider).toBe("gmail");
    expect(config.source).toBe("file");
    expect(config.recipient).toBe("destino@oryon.test");
    expect(config.gmail?.pass).toBe("abcdefghijklmnop");
  });

  it("las variables de entorno mandan sobre mail.json", async () => {
    await writeStoredMailSettings({
      provider: "gmail",
      gmailUser: "archivo@oryon.test",
      gmailAppPassword: "archivo",
    });

    process.env.GMAIL_USER = "entorno@oryon.test";
    process.env.GMAIL_APP_PASSWORD = "entorno pass";

    const config = await resolveMailConfig();
    expect(config.source).toBe("env");
    expect(config.gmail?.user).toBe("entorno@oryon.test");
    expect(config.gmail?.pass).toBe("entornopass");
  });

  it("sin configuración devuelve el buzón local", async () => {
    const config = await resolveMailConfig();
    expect(config.provider).toBe("none");
    expect(config.source).toBe("none");
    expect(config.recipient).toBe("hugo.losilla09@gmail.com");
  });
});
