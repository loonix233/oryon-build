"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/I18nProvider";

export interface TeamSeatView {
  id: string;
  email: string;
  accepted: boolean;
}

export function TeamPanel({
  seats,
  seatsUsed,
  seatsTotal,
  canInvite,
}: {
  seats: TeamSeatView[];
  seatsUsed: number;
  seatsTotal: number;
  canInvite: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function invite() {
    if (busy) return;
    setBusy(true);
    setError(null);
    setInviteUrl(null);
    setCopied(false);
    try {
      const response = await fetch("/api/team/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; url?: string; error?: string }
        | null;
      if (!response.ok || !payload?.ok) {
        setError(payload?.error ?? t("No se pudo crear la invitación."));
        return;
      }
      setInviteUrl(payload.url ?? null);
      setEmail("");
      router.refresh();
    } catch {
      setError(t("Fallo de red al invitar."));
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/team/invite?id=${encodeURIComponent(id)}`,
        { method: "DELETE" },
      );
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string }
        | null;
      if (!response.ok || !payload?.ok) {
        setError(payload?.error ?? t("No se pudo quitar la plaza."));
        return;
      }
      router.refresh();
    } catch {
      setError(t("Fallo de red al quitar la plaza."));
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
    } catch {
      setError(t("No se pudo copiar; selecciónalo a mano."));
    }
  }

  return (
    <div className="mt-6 flex flex-col gap-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
          {t("Plazas")}
        </h2>
        <span className="font-mono text-[11px] text-ink/70">
          {seatsUsed}/{seatsTotal}
        </span>
      </div>

      <ul className="divide-y divide-line/60 rounded-xl border border-line bg-surface">
        <li className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
          <span className="text-[12px] text-ink">
            {t("Tú")} · {t("Titular")}
          </span>
          <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-up">
            {t("Activo")}
          </span>
        </li>
        {seats.map((seat) => (
          <li
            key={seat.id}
            className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
          >
            <span className="text-[12px] text-ink">{seat.email}</span>
            <span className="flex items-center gap-3">
              <span
                className={`font-mono text-[9px] uppercase tracking-[0.12em] ${
                  seat.accepted ? "text-up" : "text-muted"
                }`}
              >
                {seat.accepted ? t("Activo") : t("Pendiente")}
              </span>
              <button
                type="button"
                onClick={() => void remove(seat.id)}
                disabled={busy}
                className="text-[11px] text-muted transition hover:text-down disabled:opacity-50"
              >
                {t("Quitar")}
              </button>
            </span>
          </li>
        ))}
      </ul>

      {canInvite ? (
        <div className="rounded-xl border border-line bg-surface p-4">
          <label className="flex flex-col gap-1.5">
            <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
              {t("Correo del invitado")}
            </span>
            <div className="flex flex-wrap gap-2">
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="invitado@correo.com"
                className="min-w-0 flex-1 rounded-lg border border-line bg-paper px-3 py-2 text-[12px] text-ink outline-none focus:border-accent/50"
              />
              <button
                type="button"
                onClick={() => void invite()}
                disabled={busy || !email.trim()}
                className="rounded-full bg-accent px-4 py-2 text-[11px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-50"
              >
                {busy ? t("Invitando…") : t("Invitar")}
              </button>
            </div>
          </label>

          {inviteUrl && (
            <div className="mt-3 rounded-lg border border-up/30 bg-up/[0.05] p-3">
              <p className="text-[11px] text-ink">
                {t("Copia el enlace y mándaselo al invitado:")}
              </p>
              <code className="mt-1 block break-all font-mono text-[9px] text-muted">
                {inviteUrl}
              </code>
              <button
                type="button"
                onClick={() => void copy()}
                className="mt-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[10px] text-ink transition hover:border-accent/40 hover:text-accent"
              >
                {copied ? t("Copiado") : t("Copiar enlace")}
              </button>
            </div>
          )}

          {error && <p className="mt-2 text-[11px] text-down">{error}</p>}
        </div>
      ) : (
        <p className="rounded-xl border border-line bg-surface-2/40 px-4 py-3 text-[11.5px] leading-relaxed text-muted">
          {t("Has usado las dos plazas del plan Equipo.")}
        </p>
      )}
    </div>
  );
}
