"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [devLink, setDevLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setDevLink(null);
    setBusy(true);

    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();
      if (!response.ok || !data.ok) {
        setError(data.error ?? "No se pudo enviar el correo.");
        return;
      }

      setMessage(data.message);
      setDevLink(typeof data.devLink === "string" ? data.devLink : null);
      setEmail("");
    } catch {
      setError("No hay conexión con el servidor. Inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <label className="flex flex-col gap-1.5">
        <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
          correo
        </span>
        <input
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="tu@correo.com"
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
        <div className="rounded-lg border border-accent/30 bg-accent/5 px-3 py-2.5 text-[11.5px] leading-relaxed text-ink">
          <p>{message}</p>
          {devLink ? (
            <div className="mt-2.5 border-t border-accent/20 pt-2.5">
              <p className="text-[11px] text-muted">
                Modo local: el correo no sale a internet. Abre el enlace
                directamente:
              </p>
              <a
                href={devLink}
                className="mt-1 inline-block font-medium text-accent underline"
              >
                Elegir una nueva contraseña
              </a>
            </div>
          ) : null}
        </div>
      )}

      <button
        type="submit"
        disabled={busy}
        className="mt-1 rounded-full bg-accent px-5 py-2.5 text-[13px] font-medium text-paper transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {busy ? "Enviando…" : "Enviar enlace"}
      </button>

      <Link
        href="/login"
        className="text-center text-[11.5px] text-muted transition hover:text-ink"
      >
        Volver a entrar
      </Link>
    </form>
  );
}
