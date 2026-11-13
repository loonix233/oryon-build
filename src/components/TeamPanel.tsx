"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/I18nProvider";

export interface TeamSeatView {
  id: string;
  email: string;
  accepted: boolean;
}

function initials(value: string): string {
  const name = value.split("@")[0] ?? "";
  return (name.slice(0, 1) || "?").toUpperCase();
}

export function TeamPanel({
  seats,
  seatsUsed,
  seatsTotal,
  canInvite,
  ownerEmail,
}: {
  seats: TeamSeatView[];
  seatsUsed: number;
  seatsTotal: number;
  canInvite: boolean;
  ownerEmail: string;
}) {
  const t = useT();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const free = Math.max(0, seatsTotal - 1 - seats.length);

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
    <div className="mt-6 flex flex-col gap-6">
      <section className="card-shadow-sm rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-muted/70">
              {t("Plazas")}
            </p>
            <p className="mt-1 font-display text-[26px] leading-none text-ink">
              {seatsUsed}
              <span className="text-[16px] text-muted">/{seatsTotal}</span>
            </p>
          </div>
          <div className="h-2 w-full max-w-[260px] overflow-hidden rounded-full bg-surface-2">
            <div
              className="h-full rounded-full bg-accent transition-all"
              style={{ width: `${(seatsUsed / seatsTotal) * 100}%` }}
            />
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="flex items-center gap-3 rounded-xl border border-accent/25 bg-accent/[0.04] p-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent font-display text-[15px] text-paper">
              {initials(ownerEmail)}
            </span>
            <span className="min-w-0">
              <span className="block text-[11px] font-medium text-ink">
                {t("Tú")} · {t("Titular")}
              </span>
              <span className="block truncate font-mono text-[9.5px] text-muted">
                {ownerEmail}
              </span>
            </span>
          </div>

          {seats.map((seat) => (
            <div
              key={seat.id}
              className="flex items-center gap-3 rounded-xl border border-line bg-surface-2/30 p-3.5"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-2 font-display text-[15px] text-ink/70">
                {initials(seat.email)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-mono text-[9.5px] text-ink/80">
                  {seat.email}
                </span>
                <span
                  className={`mt-1 inline-flex items-center gap-1.5 font-mono text-[8.5px] uppercase tracking-[0.12em] ${
                    seat.accepted ? "text-up" : "text-muted"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      seat.accepted ? "bg-up" : "bg-muted/50"
                    }`}
                  />
                  {seat.accepted ? t("Activo") : t("Pendiente")}
                </span>
              </span>
              <button
                type="button"
                onClick={() => void remove(seat.id)}
                disabled={busy}
                aria-label={`${t("Quitar")} ${seat.email}`}
                className="shrink-0 rounded-full p-1 text-muted transition hover:text-down disabled:opacity-50"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  className="h-3.5 w-3.5"
                  aria-hidden="true"
                >
                  <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          ))}

          {Array.from({ length: free }).map((_, index) => (
            <div
              key={`free-${index}`}
              className="flex items-center gap-3 rounded-xl border border-dashed border-line/80 p-3.5"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line text-muted/60">
                +
              </span>
              <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted/60">
                {t("Libre")}
              </span>
            </div>
          ))}
        </div>
      </section>

      {canInvite ? (
        <section className="card-shadow-sm rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <h2 className="font-display text-[20px] leading-tight text-ink">
            {t("Invitar")}
          </h2>
          <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
            {t(
              "La plaza queda reservada en cuanto generas el enlace. El invitado la activa al entrar con su cuenta.",
            )}
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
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
        </section>
      ) : (
        <p className="rounded-xl border border-line bg-surface-2/40 px-4 py-3 text-[11.5px] leading-relaxed text-muted">
          {t("Has usado las dos plazas del plan Equipo.")}
        </p>
      )}
    </div>
  );
}
