"use client";

import { useState } from "react";

export function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "ok" | "error">("idle");
  const [feedback, setFeedback] = useState("");

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setStatus("sending");
    setFeedback("");

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, message }),
      });
      const data = (await response.json()) as { ok?: boolean; message?: string; error?: string };

      if (!response.ok || !data.ok) {
        setStatus("error");
        setFeedback(data.error ?? "No se pudo enviar el mensaje.");
        return;
      }

      setStatus("ok");
      setFeedback(data.message ?? "Mensaje enviado.");
      setName("");
      setEmail("");
      setMessage("");
    } catch {
      setStatus("error");
      setFeedback("No se pudo conectar con el servidor.");
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-6"
    >
      <label className="flex flex-col gap-1.5">
        <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
          Nombre
        </span>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="field"
          placeholder="Tu nombre"
          required
          minLength={2}
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
          Correo
        </span>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="field"
          placeholder="tu@correo.com"
          required
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
          Mensaje
        </span>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="field min-h-[120px] resize-none"
          placeholder="Describe tu problema o sugerencia..."
          required
          minLength={10}
          maxLength={2000}
        />
        <span className="text-right font-mono text-[9px] text-muted/60">
          {message.length}/2000
        </span>
      </label>

      <button
        type="submit"
        disabled={status === "sending"}
        className="self-start rounded-full bg-accent px-6 py-2.5 text-[13px] font-medium text-paper transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {status === "sending" ? "EnviandoÃ¢â‚¬Â¦" : "Enviar mensaje"}
      </button>

      {feedback ? (
        <p
          className={`rounded-lg border px-4 py-2.5 text-[12px] leading-relaxed ${
            status === "ok"
              ? "border-up/40 bg-up/10 text-up"
              : "border-down/40 bg-down/5 text-down"
          }`}
        >
          {feedback}
        </p>
      ) : null}
    </form>
  );
}