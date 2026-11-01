"use client";

import { useState } from "react";
import { Nav } from "@/components/Nav";

export default function ContactoPage() {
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
    <>
      <Nav />

      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-12">
        <header className="mb-10 flex flex-col gap-4 border-b border-line pb-6">
          <div>
            <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
              <span className="h-px w-6 bg-accent/40" />
              atenciÃ³n 24 h
            </p>
            <h1 className="mt-3 font-display text-[clamp(40px,7vw,72px)] leading-[0.95] tracking-tight text-ink">
              Contacto
            </h1>
            <p className="mt-4 max-w-2xl text-[14px] leading-[1.9] text-muted">
              Â¿Tienes un problema, una duda o una sugerencia? EscrÃ­beme y te
              respondo lo antes posible. Solo se permite un mensaje por hora.
            </p>
          </div>
        </header>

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
              className="field min-h-[120px] resize-y"
              placeholder="Describe tu problema o sugerenciaâ€¦"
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
            {status === "sending" ? "Enviandoâ€¦" : "Enviar mensaje"}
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

        <p className="mt-6 text-[11px] leading-relaxed text-muted">
          Los mensajes se envÃ­an por correo a soporte. Solo se permite un envÃ­o
          por hora para evitar spam. Si tienes una urgencia, incluye tu correo
          en el mensaje.
        </p>
      </main>
    </>
  );
}