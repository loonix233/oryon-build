"use client";

import { useState } from "react";
import { useT } from "@/components/I18nProvider";
import { PLANS } from "@/lib/billing/plans";

interface Feedback {
  kind: "ok" | "error";
  text: string;
}

export function WaitlistForm({
  defaultEmail = "",
  defaultPlan = "pro",
  source = "precios",
}: {
  defaultEmail?: string;
  defaultPlan?: "pro" | "team";
  source?: string;
}) {
  const t = useT();
  const [email, setEmail] = useState(defaultEmail);
  const [name, setName] = useState("");
  const [plan, setPlan] = useState<"pro" | "team">(defaultPlan);
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !consent) return;
    setBusy(true);
    setFeedback(null);
    try {
      const response = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          name,
          plan,
          message,
          source,
          consent: true,
        }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; message?: string; error?: string }
        | null;
      if (!response.ok || !payload?.ok) {
        setFeedback({
          kind: "error",
          text: payload?.error ?? t("No se pudo guardar la solicitud."),
        });
        return;
      }
      setFeedback({
        kind: "ok",
        text:
          payload.message ??
          t("Estás en la lista. Te avisaremos cuando abramos plazas."),
      });
      setMessage("");
    } catch {
      setFeedback({
        kind: "error",
        text: t("Fallo de red al guardar la solicitud."),
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      className="rounded-2xl border border-line bg-surface p-5"
    >
      <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-accent">
        {t("lista de espera")}
      </p>
      <h2 className="mt-2 font-display text-[26px] text-ink">
        {t("Reserva el precio fundador")}
      </h2>
      <p className="mt-2 text-[12px] leading-relaxed text-muted">
        {t(
          "Las primeras 100 cuentas mantienen el precio fundador mientras sigan suscritas. Sin pago ahora: te avisamos antes de abrir Stripe.",
        )}
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            {t("correo")}
          </span>
          <input
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="tu@correo.com"
            className="rounded-lg border border-line bg-paper px-3 py-2 text-[12px] text-ink outline-none focus:border-accent/50"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            {t("nombre")} <span className="text-muted/40">({t("opcional")})</span>
          </span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={80}
            placeholder={t("Cómo te llamas")}
            className="rounded-lg border border-line bg-paper px-3 py-2 text-[12px] text-ink outline-none focus:border-accent/50"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            {t("plan")}
          </span>
          <select
            value={plan}
            onChange={(event) =>
              setPlan(event.target.value === "team" ? "team" : "pro")
            }
            className="rounded-lg border border-line bg-paper px-3 py-2 text-[12px] text-ink outline-none focus:border-accent/50"
          >
            {PLANS.filter((item) => item.id !== "free").map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ·{" "}
                {item.founderPriceMonthly ?? item.priceMonthly} €/mes fundador
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 sm:col-span-2">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
            {t("qué necesitas")} <span className="text-muted/40">({t("opcional")})</span>
          </span>
          <textarea
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            maxLength={500}
            rows={3}
            placeholder={t("Cuéntanos si vienes de otro backtester, cuántos mercados usas…")}
            className="rounded-lg border border-line bg-paper px-3 py-2 text-[12px] leading-relaxed text-ink outline-none focus:border-accent/50"
          />
        </label>
      </div>

      <label className="mt-4 flex items-start gap-2 text-[10px] leading-relaxed text-muted">
        <input
          type="checkbox"
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
          className="mt-0.5"
        />
        <span>
          {t("Acepto que Oryon me avise por correo cuando abra el pago.")}{" "}
          <a href="/legal/privacidad" className="text-accent hover:underline">
            {t("Privacidad")}
          </a>
          .
        </span>
      </label>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={busy || !consent}
          className="rounded-full bg-accent px-5 py-2.5 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? t("Guardando…") : t("Apuntarme a la lista")}
        </button>
        <span className="text-[10px] text-muted/70">
          {t("Sin tarjeta. Sin compromiso.")}
        </span>
      </div>

      {feedback && (
        <p
          className={`mt-3 text-[11.5px] leading-relaxed ${
            feedback.kind === "ok" ? "text-up" : "text-down"
          }`}
        >
          {feedback.text}
        </p>
      )}
    </form>
  );
}
