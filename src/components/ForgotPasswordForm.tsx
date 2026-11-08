"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useT } from "@/components/I18nProvider";

export function ForgotPasswordForm() {
  const t = useT();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setBusy(true);

    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();
      if (!response.ok || !data.ok) {
        setError(
          data.error ? t(data.error) : t("No se pudo enviar el correo."),
        );
        return;
      }

      setMessage(data.message);
      setEmail("");
    } catch {
      setError(t("No hay conexión con el servidor. Inténtalo de nuevo."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <label className="flex flex-col gap-1.5">
        <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
          {t("correo")}
        </span>
        <input
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder={t("tu@correo.com")}
          className="w-full rounded-lg border border-line bg-paper/60 px-3 py-2.5 text-[13px] text-ink outline-none transition focus:border-accent/60 focus:bg-surface"
        />
      </label>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-down/30 bg-down/5 px-3 py-2 text-[11.5px] leading-relaxed text-down"
        >
          {error}
        </p>
      )}

      {message && (
        <p className="rounded-lg border border-accent/30 bg-accent/5 px-3 py-2 text-[11.5px] leading-relaxed text-ink">
          {message}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="mt-1 rounded-full bg-accent px-5 py-2.5 text-[13px] font-medium text-paper transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {busy ? t("Enviando…") : t("Enviar enlace")}
      </button>

      <Link
        href="/login"
        className="text-center text-[11.5px] text-muted transition hover:text-ink"
      >
        {t("Volver a entrar")}
      </Link>
    </form>
  );
}
