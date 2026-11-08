"use client";

import { useState } from "react";
import { useT } from "@/components/I18nProvider";

/**
 * Botón para encender el trading algorítmico de MT5.
 *
 * MT5 no deja activarlo por API, así que la app cierra el terminal, deja
 * preparada la opción y lo vuelve a abrir. Tarda unos 15-30 segundos.
 */
export function AlgoTradingButton({ onDone }: { onDone?: () => void }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const activate = async () => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/desktop/algotrading", {
        method: "POST",
      });
      const data = (await response.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        already?: boolean;
        restarted?: boolean;
      } | null;

      if (!response.ok || !data?.ok) {
        throw new Error(data?.error ?? "No se pudo activar.");
      }

      setMessage(
        data.already
          ? "Ya estaba activo."
          : "MT5 reiniciado con el trading algorítmico activo.",
      );
      onDone?.();
    } catch (activateError) {
      setError(
        activateError instanceof Error
          ? activateError.message
          : "No se pudo activar el trading algorítmico.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 flex flex-col gap-2">
      <button
        type="button"
        onClick={() => void activate()}
        disabled={busy}
        className="self-start rounded-full bg-accent px-4 py-1.5 text-[11px] text-paper transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? t("Reiniciando MT5…") : t("Activar trading algorítmico")}
      </button>
      {busy ? (
        <span className="text-[11px] text-muted">
          {t("Oryon cierra MetaTrader, lo vuelve a abrir y comprueba que el botón queda encendido. No cierres la app.")}
        </span>
      ) : null}
      {message ? (
        <span className="text-[11px] text-accent">{message}</span>
      ) : null}
      {error ? <span className="text-[11px] text-down">{error}</span> : null}
    </div>
  );
}
