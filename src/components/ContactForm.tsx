"use client";

import Link from "next/link";
import { useState } from "react";
import { useT } from "@/components/I18nProvider";
import {
  CONTACT_PRIORITIES,
  CONTACT_REPLY_CHANNELS,
  CONTACT_TOPICS,
} from "@/lib/email/contact";

interface FormState {
  name: string;
  email: string;
  company: string;
  phone: string;
  topic: string;
  priority: string;
  subject: string;
  message: string;
  replyVia: string;
  telegram: string;
  consent: boolean;
  /** Campo señuelo para bots; una persona nunca lo ve ni lo rellena. */
  website: string;
}

const INITIAL: FormState = {
  name: "",
  email: "",
  company: "",
  phone: "",
  topic: "soporte",
  priority: "normal",
  subject: "",
  message: "",
  replyVia: "email",
  telegram: "",
  consent: false,
  website: "",
};

type Status = "idle" | "sending" | "ok" | "warn" | "error";

function SectionHeader({
  step,
  title,
  hint,
}: {
  step: string;
  title: string;
  hint?: string;
}) {
  return (
    <div className="mb-4 border-b border-line pb-3">
      <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-accent">
        {step} · {title}
      </p>
      {hint ? (
        <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
      {children}
    </span>
  );
}

export function ContactForm() {
  const t = useT();
  const [form, setForm] = useState<FormState>(INITIAL);
  const [status, setStatus] = useState<Status>("idle");
  const [feedback, setFeedback] = useState("");

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setStatus("sending");
    setFeedback("");

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        delivered?: boolean;
        delivery?: string;
        message?: string;
        error?: string;
      };

      if (!response.ok || !data.ok) {
        setStatus("error");
        setFeedback(t(data.error ?? "No se pudo enviar el mensaje."));
        return;
      }

      if (data.delivered === false) {
        setStatus("warn");
        setFeedback(
          t(
            data.message ??
              "Mensaje guardado, pero el correo saliente aún no está configurado.",
          ),
        );
        return;
      }

      setStatus("ok");
      setFeedback(t(data.message ?? "Mensaje enviado. Te responderé pronto."));
      setForm(INITIAL);
    } catch {
      setStatus("error");
      setFeedback(t("No se pudo conectar con el servidor."));
    }
  }

  const sending = status === "sending";

  return (
    <form
      onSubmit={handleSubmit}
      className="card-shadow flex flex-col rounded-xl border border-line bg-surface"
    >
      <div className="border-b border-line px-6 py-5 sm:px-8">
        <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-accent">
          {t("formulario")}
        </p>
        <h2 className="mt-2 font-display text-[28px] leading-tight tracking-tight text-ink">
          {t("Cuéntame qué necesitas")}
        </h2>
        <p className="mt-2 text-[12.5px] leading-relaxed text-muted">
          {t(
            "Cuanta más información me des, más rápido podré ayudarte. Los campos con * son obligatorios.",
          )}
        </p>
      </div>

      <div className="flex flex-col gap-7 px-6 py-6 sm:px-8">
        <section>
          <SectionHeader
            step="01"
            title={t("Tus datos")}
            hint={t("Solo los uso para responderte. No se publican ni se comparten.")}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <Label>{t("Nombre *")}</Label>
              <input
                type="text"
                value={form.name}
                onChange={(event) => update("name", event.target.value)}
                className="field"
                placeholder={t("Tu nombre")}
                autoComplete="name"
                required
                minLength={2}
                maxLength={80}
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <Label>{t("Correo *")}</Label>
              <input
                type="email"
                value={form.email}
                onChange={(event) => update("email", event.target.value)}
                className="field"
                placeholder={t("tu@correo.com")}
                autoComplete="email"
                required
                maxLength={160}
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <Label>{t("Empresa o proyecto")}</Label>
              <input
                type="text"
                value={form.company}
                onChange={(event) => update("company", event.target.value)}
                className="field"
                placeholder={t("Opcional")}
                autoComplete="organization"
                maxLength={80}
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <Label>{t("Teléfono")}</Label>
              <input
                type="tel"
                value={form.phone}
                onChange={(event) => update("phone", event.target.value)}
                className="field"
                placeholder={t("Opcional")}
                autoComplete="tel"
                inputMode="tel"
                maxLength={30}
              />
            </label>
          </div>
        </section>

        <section>
          <SectionHeader
            step="02"
            title={t("El motivo")}
            hint={t(
              "Elige la categoría que mejor encaje para enviarlo a la persona correcta.",
            )}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <Label>{t("Motivo *")}</Label>
              <select
                value={form.topic}
                onChange={(event) => update("topic", event.target.value)}
                className="field"
                required
              >
                {CONTACT_TOPICS.map((topic) => (
                  <option key={topic.value} value={topic.value}>
                    {t(topic.label)}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <Label>{t("Urgencia")}</Label>
              <select
                value={form.priority}
                onChange={(event) => update("priority", event.target.value)}
                className="field"
              >
                {CONTACT_PRIORITIES.map((priority) => (
                  <option key={priority.value} value={priority.value}>
                    {t(priority.label)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="mt-4 flex flex-col gap-1.5">
            <Label>{t("Asunto *")}</Label>
            <input
              type="text"
              value={form.subject}
              onChange={(event) => update("subject", event.target.value)}
              className="field"
              placeholder={t("Resume el tema en una línea")}
              required
              minLength={3}
              maxLength={120}
            />
          </label>
        </section>

        <section>
          <SectionHeader
            step="03"
            title={t("El mensaje")}
            hint={t(
              "Si es un error, indica qué estabas haciendo, el activo o la estrategia y lo que esperabas ver.",
            )}
          />
          <label className="flex flex-col gap-1.5">
            <Label>{t("Detalle *")}</Label>
            <textarea
              value={form.message}
              onChange={(event) => update("message", event.target.value)}
              className="field min-h-[160px] resize-y"
              placeholder={t(
                "Describe tu problema, duda o sugerencia con el mayor detalle posible...",
              )}
              required
              minLength={20}
              maxLength={3000}
            />
            <span className="flex items-center justify-between font-mono text-[9px] text-muted/60">
              <span>{t("mínimo 20 caracteres")}</span>
              <span>{form.message.length}/3000</span>
            </span>
          </label>
        </section>

        <section>
          <SectionHeader
            step="04"
            title={t("Cómo responderte")}
            hint={t(
              "Si eliges Telegram, escribe tu usuario público. Nunca pido contraseñas ni códigos.",
            )}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <Label>{t("Prefiero respuesta")}</Label>
              <select
                value={form.replyVia}
                onChange={(event) => update("replyVia", event.target.value)}
                className="field"
              >
                {CONTACT_REPLY_CHANNELS.map((channel) => (
                  <option key={channel.value} value={channel.value}>
                    {t(channel.label)}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <Label>{t("Usuario de Telegram")}</Label>
              <input
                type="text"
                value={form.telegram}
                onChange={(event) => update("telegram", event.target.value)}
                className="field"
                placeholder={t("@usuario (opcional)")}
                maxLength={33}
              />
            </label>
          </div>

          <label className="mt-4 flex items-start gap-3 rounded-lg border border-line bg-paper/40 px-4 py-3">
            <input
              type="checkbox"
              checked={form.consent}
              onChange={(event) => update("consent", event.target.checked)}
              className="mt-0.5 h-3.5 w-3.5 accent-[var(--color-accent)]"
              required
            />
            <span className="text-[11.5px] leading-relaxed text-muted">
              {t(
                "Acepto que Oryon use estos datos únicamente para responderme. No se ceden a terceros ni se usan para publicidad.",
              )}{" "}
              <span className="text-accent">*</span>
            </span>
          </label>

          {/* Señuelo anti-spam: invisible para personas. */}
          <div className="hidden" aria-hidden="true">
            <label>
              {t("No rellenar")}
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={form.website}
                onChange={(event) => update("website", event.target.value)}
              />
            </label>
          </div>
        </section>
      </div>

      <div className="flex flex-col gap-4 border-t border-line px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <p className="max-w-sm text-[10.5px] leading-relaxed text-muted/70">
          {t("Un mensaje por hora. Si es urgente, repite «urgente» en el asunto.")}
        </p>
        <button
          type="submit"
          disabled={sending}
          className="rounded-full bg-accent px-7 py-2.5 text-[13px] font-medium text-paper transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {sending ? t("Enviando…") : t("Enviar mensaje")}
        </button>
      </div>

      {feedback ? (
        <div
          role="status"
          aria-live="polite"
          className={`mx-6 mb-6 rounded-lg border px-4 py-3 text-[12px] leading-relaxed sm:mx-8 ${
            status === "ok"
              ? "border-up/40 bg-up/10 text-up"
              : status === "warn"
                ? "border-accent/40 bg-accent/5 text-ink"
                : "border-down/40 bg-down/5 text-down"
          }`}
        >
          <p>{feedback}</p>
          {status === "warn" ? (
            <Link
              href="/cuenta#correo"
              className="mt-2 inline-block font-medium text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent"
            >
              {t("Configurar correo de salida")}
            </Link>
          ) : null}
        </div>
      ) : null}
    </form>
  );
}
