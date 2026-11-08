"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/I18nProvider";

export interface ExternalPosition {
  ticket: string;
  symbol: string;
  side: "long" | "short";
  volume: number;
  entryPrice: number;
  profit: number;
  magic: number;
  openedAt: string | null;
}

export function ExternalPositions({
  positions,
  currency,
}: {
  positions: ExternalPosition[];
  currency: string;
}) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function close(ticket: string) {
    const confirmed = window.confirm(
      `${t("¿Cerrar la posición")} ${ticket} ${t("a mercado? Se ejecutará en la cuenta de MetaTrader 5.")}`,
    );
    if (!confirmed) return;

    setBusy(ticket);
    setError(null);

    try {
      const response = await fetch("/api/copy/external", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticket }),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string }
        | null;
      if (!response.ok || !data?.ok) {
        throw new Error(data?.error ?? "No se pudo cerrar la posición.");
      }
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Error inesperado.");
    } finally {
      setBusy(null);
    }
  }

  if (positions.length === 0) {
    return (
      <p className="text-[12px] leading-relaxed text-muted">
        {t("No hay posiciones ajenas a Oryon ahora mismo. Cuando te suscribas a una señal en MetaTrader 5, sus operaciones aparecerán aquí.")}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {positions.map((position) => (
        <div
          key={position.ticket}
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line/70 px-3 py-2.5"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span
              className={`rounded px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] ${
                position.side === "long"
                  ? "bg-up/10 text-up"
                  : "bg-down/10 text-down"
              }`}
            >
              {position.side === "long" ? "largo" : "corto"}
            </span>
            <span className="font-mono text-[11.5px] text-ink">
              {position.symbol}
            </span>
            <span className="font-mono text-[10px] text-muted">
              {position.volume} {t("lotes")}
            </span>
            <span className="font-mono text-[10px] text-muted/70">
              {t("magic")} {position.magic}
            </span>
          </div>

          <div className="flex items-center gap-4">
            <span
              className={`font-mono text-[11.5px] ${
                position.profit >= 0 ? "text-up" : "text-down"
              }`}
            >
              {position.profit >= 0 ? "+" : ""}
              {position.profit.toFixed(2)} {currency}
            </span>
            <button
              type="button"
              onClick={() => close(position.ticket)}
              disabled={busy === position.ticket}
              className="rounded-full border border-down/30 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.12em] text-down transition hover:bg-down/5 disabled:opacity-50"
            >
              {busy === position.ticket ? t("cerrando…") : t("cerrar")}
            </button>
          </div>
        </div>
      ))}
      {error && <p className="text-[10.5px] text-down">{error}</p>}
    </div>
  );
}
