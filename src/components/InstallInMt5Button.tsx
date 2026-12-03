"use client";

import { useState } from "react";
import { useT } from "@/components/I18nProvider";

/**
 * Copia la estrategia al MetaTrader 5 del PC y la compila.
 *
 * Es la vía fiable para usar la estrategia en MT5: aparece en el Navegador
 * (Expert Advisors → Oryon) y desde ahí se prueba o se arrastra a un gráfico.
 */
export function InstallInMt5Button({
  strategyId,
  versionId,
  timeframe,
}: {
  strategyId: string;
  versionId?: string;
  timeframe?: string;
}) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const install = async () => {
    setBusy(true);
    setResult(null);
    try {
      const response = await fetch(`/api/strategies/${strategyId}/mt5`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(versionId ? { versionId } : {}),
          ...(timeframe ? { timeframe } : {}),
        }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; message?: string; error?: string }
        | null;
      setResult({
        ok: Boolean(payload?.ok),
        message:
          payload?.message ?? payload?.error ?? t("No se pudo instalar en MT5."),
      });
    } catch {
      setResult({ ok: false, message: t("Fallo de red al instalar en MT5.") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={() => void install()}
        disabled={busy}
        title={t(
          "Copia el EA en tu MetaTrader 5 y lo compila. Aparecerá en el Navegador, dentro de Expert Advisors → Oryon.",
        )}
        className="rounded-full border border-accent/40 bg-accent/5 px-4 py-1.5 text-[12px] text-accent transition hover:bg-accent/10 disabled:opacity-50"
      >
        {busy ? t("Instalando…") : t("Instalar en MT5")}
      </button>
      {result ? (
        <span
          className={`max-w-xs text-right text-[10px] leading-relaxed ${
            result.ok ? "text-up" : "text-down"
          }`}
        >
          {result.message}
        </span>
      ) : null}
    </span>
  );
}
