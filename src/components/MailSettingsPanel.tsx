"use client";

import { useEffect, useState } from "react";
import { useT } from "@/components/I18nProvider";

type Provider = "gmail" | "smtp" | "resend";

interface PublicSettings {
  provider: "gmail" | "smtp" | "resend" | "none";
  source: "env" | "file" | "cloud" | "none";
  delivery: "smtp" | "resend" | "outbox";
  user: string;
  from: string;
  recipient: string;
  hasPassword: boolean;
  editable: boolean;
}

interface Feedback {
  kind: "ok" | "error";
  text: string;
}

const PROVIDERS: { value: Provider; label: string; hint: string }[] = [
  {
    value: "gmail",
    label: "Gmail",
    hint: "Recomendado. Necesita una contraseña de aplicación de Google.",
  },
  {
    value: "smtp",
    label: "SMTP",
    hint: "Cualquier proveedor con servidor SMTP propio.",
  },
  {
    value: "resend",
    label: "Resend",
    hint: "Envío por HTTPS con una clave de API.",
  },
];

export function MailSettingsPanel({ defaultEmail }: { defaultEmail: string }) {
  const t = useT();
  const [settings, setSettings] = useState<PublicSettings | null>(null);
  const [provider, setProvider] = useState<Provider>("gmail");
  const [gmailUser, setGmailUser] = useState(defaultEmail);
  const [gmailAppPassword, setGmailAppPassword] = useState("");
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState("465");
  const [smtpSecure, setSmtpSecure] = useState(true);
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpPass, setSmtpPass] = useState("");
  const [resendKey, setResendKey] = useState("");
  const [recipient, setRecipient] = useState(defaultEmail);
  const [from, setFrom] = useState("");

  const [busy, setBusy] = useState<"save" | "test" | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const response = await fetch("/api/mail/settings", {
          cache: "no-store",
        });
        if (!response.ok) return;
        const data = (await response.json()) as {
          settings?: PublicSettings;
        };
        if (!active || !data.settings) return;

        setSettings(data.settings);
        if (data.settings.provider !== "none") {
          setProvider(data.settings.provider);
        }
        if (data.settings.user) setGmailUser(data.settings.user);
        setRecipient(data.settings.recipient || defaultEmail);
        setFrom(data.settings.from || "");
      } catch {
        // Sin conexión: el panel queda con los valores por defecto.
      }
    })();

    return () => {
      active = false;
    };
  }, [defaultEmail]);

  function payload() {
    return {
      provider,
      gmailUser: provider === "gmail" ? gmailUser : undefined,
      gmailAppPassword:
        provider === "gmail" && gmailAppPassword.trim()
          ? gmailAppPassword
          : undefined,
      smtpHost: provider === "smtp" ? smtpHost : undefined,
      smtpPort: provider === "smtp" ? Number(smtpPort) : undefined,
      smtpSecure: provider === "smtp" ? smtpSecure : undefined,
      smtpUser: provider === "smtp" ? smtpUser : undefined,
      smtpPass:
        provider === "smtp" && smtpPass.trim() ? smtpPass : undefined,
      resendKey:
        provider === "resend" && resendKey.trim() ? resendKey : undefined,
      recipient: recipient || undefined,
      from: from || undefined,
    };
  }

  async function persist(): Promise<boolean> {
    try {
      const response = await fetch("/api/mail/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload()),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        message?: string;
        settings?: PublicSettings;
      };

      if (!response.ok || !data.ok) {
        setFeedback({
          kind: "error",
          text: data.error
            ? t(data.error)
            : t("No se pudo guardar la configuración."),
        });
        return false;
      }

      if (data.settings) setSettings(data.settings);
      setGmailAppPassword("");
      setSmtpPass("");
      setResendKey("");
      setFeedback({
        kind: "ok",
        text: data.message ?? t("Configuración guardada."),
      });
      return true;
    } catch {
      setFeedback({
        kind: "error",
        text: t("No hay conexión con el servidor."),
      });
      return false;
    }
  }

  async function save() {
    setBusy("save");
    setFeedback(null);
    try {
      await persist();
    } finally {
      setBusy(null);
    }
  }

  async function sendTest() {
    setBusy("test");
    setFeedback(null);
    try {
      // Si el correo lo gestiona el sistema (servidor de Oryon o variables de
      // entorno), no hay nada que guardar: se prueba directamente.
      if (settings?.editable && !(await persist())) return;

      // La prueba se envía siempre a la dirección de la propia cuenta.
      const response = await fetch("/api/mail/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };

      if (!response.ok || !data.ok) {
        setFeedback({
          kind: "error",
          text: data.error
            ? t(data.error)
            : t("No se pudo enviar el correo de prueba."),
        });
        return;
      }

      setFeedback({
        kind: "ok",
        text: data.message ?? t("Correo de prueba enviado."),
      });
    } catch {
      setFeedback({
        kind: "error",
        text: t("No hay conexión con el servidor."),
      });
    } finally {
      setBusy(null);
    }
  }

  async function disable() {
    setBusy("save");
    setFeedback(null);
    try {
      const response = await fetch("/api/mail/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: "none" }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
        settings?: PublicSettings;
      };
      if (!response.ok || !data.ok) {
        setFeedback({
          kind: "error",
          text: data.error
            ? t(data.error)
            : t("No se pudo desactivar el correo."),
        });
        return;
      }
      if (data.settings) setSettings(data.settings);
      setFeedback({
        kind: "ok",
        text: data.message ?? t("Correo desactivado."),
      });
    } catch {
      setFeedback({
        kind: "error",
        text: t("No hay conexión con el servidor."),
      });
    } finally {
      setBusy(null);
    }
  }

  const active = settings?.delivery === "smtp" || settings?.delivery === "resend";
  const editable = settings?.editable !== false;
  const providerHint = t(
    PROVIDERS.find((item) => item.value === provider)?.hint ?? "",
  );

  return (
    <section
      id="correo"
      className="card-shadow mb-6 scroll-mt-24 rounded-xl border border-line bg-surface"
    >
      <header className="flex flex-col gap-3 border-b border-line px-6 py-5 sm:flex-row sm:items-start sm:justify-between sm:px-8">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-accent">
            {t("correo de salida")}
          </p>
          <h2 className="mt-2 font-display text-[26px] tracking-tight text-ink">
            {t("Que los mensajes lleguen")}
          </h2>
          <p className="mt-2 max-w-xl text-[12px] leading-relaxed text-muted">
            {settings?.source === "cloud"
              ? t(
                  "El formulario de contacto y los avisos de la cuenta salen desde el servidor de Oryon. No se guardan credenciales en este PC.",
                )
              : t(
                  "El formulario de contacto y los avisos de la cuenta usan este correo. Las credenciales se guardan solo en este PC, en",
                )}{" "}
            {settings?.source === "cloud" ? null : (
              <>
                <code className="font-mono text-[10.5px]">
                  %APPDATA%/Oryon/mail.json
                </code>
                .
              </>
            )}
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full border px-3 py-1 font-mono text-[9px] uppercase tracking-[0.16em] ${
            active
              ? "border-up/40 bg-up/10 text-up"
              : "border-accent/40 bg-accent/5 text-accent"
          }`}
        >
          {active
            ? settings?.source === "cloud"
              ? t("activo · servidor Oryon")
              : settings?.delivery === "resend"
                ? t("activo · resend")
                : t("activo · smtp")
            : t("sin configurar")}
        </span>
      </header>

      <div className="flex flex-col gap-5 px-6 py-6 sm:px-8">
        {settings?.source === "cloud" ? (
          <p className="rounded-lg border border-up/40 bg-up/[0.04] px-4 py-3 text-[11.5px] leading-relaxed text-ink">
            {t(
              "Los correos salen desde el servidor de Oryon con el remitente de la marca. No se usa tu cuenta personal.",
            )}
          </p>
        ) : settings?.source === "env" ? (
          <p className="rounded-lg border border-line bg-paper/50 px-4 py-3 text-[11.5px] leading-relaxed text-muted">
            {t("Ahora mismo manda la configuración del sistema (")}
            <code className="font-mono text-[10.5px]">RESEND_API_KEY</code> /{" "}
            <code className="font-mono text-[10.5px]">ORYON_MAIL_FROM</code>
            {t(
              "). Para editar desde aquí, quita esas variables de entorno y reinicia.",
            )}
          </p>
        ) : !editable ? (
          <p className="rounded-lg border border-accent/40 bg-accent/5 px-4 py-3 text-[11.5px] leading-relaxed text-ink">
            {t(
              "El correo de salida no está disponible. Empareja este PC con tu cuenta de Oryon para enviar correos.",
            )}
          </p>
        ) : null}

        {editable ? (
          <>
        <div className="flex flex-wrap gap-2">
          {PROVIDERS.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => {
                setProvider(item.value);
                setFeedback(null);
              }}
              disabled={!editable}
              className={`rounded-full border px-4 py-1.5 text-[11.5px] transition disabled:opacity-50 ${
                provider === item.value
                  ? "border-accent bg-accent text-paper"
                  : "border-line bg-surface text-muted hover:border-accent/40 hover:text-accent"
              }`}
            >
              {t(item.label)}
            </button>
          ))}
        </div>

        <p className="text-[11px] leading-relaxed text-muted/80">
          {providerHint}
        </p>

        {provider === "gmail" ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-[11px] text-muted">
              {t("Cuenta de Gmail")}
              <input
                type="email"
                value={gmailUser}
                onChange={(event) => setGmailUser(event.target.value)}
                className="field"
                placeholder={t("tu.correo@gmail.com")}
                autoComplete="username"
                disabled={!editable}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-[11px] text-muted">
              {t("Contraseña de aplicación")}
              <input
                type="password"
                value={gmailAppPassword}
                onChange={(event) => setGmailAppPassword(event.target.value)}
                className="field"
                placeholder={
                  settings?.hasPassword
                    ? t("Guardada · escribe otra para cambiarla")
                    : t("16 caracteres, sin espacios")
                }
                autoComplete="new-password"
                disabled={!editable}
              />
            </label>
            <div className="rounded-lg border border-line bg-paper/40 px-4 py-3 text-[10.5px] leading-relaxed text-muted sm:col-span-2">
              <p className="font-medium text-ink">
                {t("Cómo conseguir la contraseña de aplicación")}
              </p>
              <ol className="mt-1.5 list-decimal space-y-1 pl-4">
                <li>
                  {t(
                    "Activa la verificación en dos pasos en tu cuenta de Google.",
                  )}
                </li>
                <li>
                  {t("Entra en")}{" "}
                  <a
                    href="https://myaccount.google.com/apppasswords"
                    target="_blank"
                    rel="noreferrer"
                    className="text-accent hover:underline"
                  >
                    myaccount.google.com/apppasswords
                  </a>
                  .
                </li>
                <li>
                  {t(
                    "Crea una para «Oryon» y pégala aquí. Son 16 caracteres; no es tu contraseña normal de Gmail.",
                  )}
                </li>
              </ol>
            </div>
          </div>
        ) : null}

        {provider === "smtp" ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-[11px] text-muted">
              {t("Servidor SMTP")}
              <input
                type="text"
                value={smtpHost}
                onChange={(event) => setSmtpHost(event.target.value)}
                className="field"
                placeholder={t("smtp.tuproveedor.com")}
                disabled={!editable}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-[11px] text-muted">
              {t("Puerto")}
              <input
                type="number"
                value={smtpPort}
                onChange={(event) => setSmtpPort(event.target.value)}
                className="field"
                placeholder="465"
                min={1}
                max={65535}
                disabled={!editable}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-[11px] text-muted">
              {t("Usuario")}
              <input
                type="text"
                value={smtpUser}
                onChange={(event) => setSmtpUser(event.target.value)}
                className="field"
                autoComplete="username"
                disabled={!editable}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-[11px] text-muted">
              {t("Contraseña")}
              <input
                type="password"
                value={smtpPass}
                onChange={(event) => setSmtpPass(event.target.value)}
                className="field"
                placeholder={
                  settings?.hasPassword
                    ? t("Guardada · escribe otra para cambiarla")
                    : ""
                }
                autoComplete="new-password"
                disabled={!editable}
              />
            </label>
            <label className="flex items-center gap-2 text-[11px] text-muted sm:col-span-2">
              <input
                type="checkbox"
                checked={smtpSecure}
                onChange={(event) => setSmtpSecure(event.target.checked)}
                className="h-3.5 w-3.5 accent-[var(--color-accent)]"
                disabled={!editable}
              />
              {t(
                "Conexión segura (SSL/TLS). Desmárcalo solo si tu proveedor usa STARTTLS en el puerto 587.",
              )}
            </label>
          </div>
        ) : null}

        {provider === "resend" ? (
          <label className="flex flex-col gap-1.5 text-[11px] text-muted">
            {t("Clave de API de Resend")}
            <input
              type="password"
              value={resendKey}
              onChange={(event) => setResendKey(event.target.value)}
              className="field"
              placeholder={
                settings?.hasPassword
                  ? t("Guardada · escribe otra para cambiarla")
                  : "re_..."
              }
              autoComplete="off"
              disabled={!editable}
            />
          </label>
        ) : null}

        <div className="grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-[11px] text-muted">
            {t("Recibir los mensajes en")}
            <input
              type="email"
              value={recipient}
              onChange={(event) => setRecipient(event.target.value)}
              className="field"
              placeholder="tu.correo@gmail.com"
              disabled={!editable}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-[11px] text-muted">
            {t("Remitente visible")}
            <input
              type="text"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
              className="field"
              placeholder={`Oryon <${t("tu.correo@gmail.com")}>`}
              disabled={!editable}
            />
          </label>
        </div>
          </>
        ) : null}

        <div className="flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-end">
          <div className="flex flex-wrap gap-2">
            {editable ? (
              <>
                <button
                  type="button"
                  onClick={disable}
                  disabled={busy !== null}
                  className="rounded-full border border-line px-4 py-2 text-[11.5px] text-muted transition hover:border-down/40 hover:text-down disabled:opacity-50"
                >
                  {t("Desactivar")}
                </button>
                <button
                  type="button"
                  onClick={save}
                  disabled={busy !== null}
                  className="rounded-full border border-line bg-surface px-4 py-2 text-[11.5px] text-ink transition hover:border-accent/40 hover:text-accent disabled:opacity-50"
                >
                  {busy === "save" ? t("Guardando…") : t("Guardar")}
                </button>
              </>
            ) : null}
            <button
              type="button"
              onClick={sendTest}
              disabled={busy !== null || !settings}
              className="rounded-full bg-accent px-4 py-2 text-[11.5px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-50"
            >
              {busy === "test"
                ? t("Enviando…")
                : editable
                  ? t("Guardar y enviar prueba")
                  : t("Enviar prueba")}
            </button>
          </div>
        </div>

        {feedback ? (
          <p
            role="status"
            aria-live="polite"
            className={`rounded-lg border px-4 py-3 text-[11.5px] leading-relaxed ${
              feedback.kind === "ok"
                ? "border-up/40 bg-up/10 text-up"
                : "border-down/40 bg-down/5 text-down"
            }`}
          >
            {feedback.text}
          </p>
        ) : null}
      </div>
    </section>
  );
}
