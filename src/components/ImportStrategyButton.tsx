"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/components/I18nProvider";

/** Importa un JSON exportado por Oryon y abre la estrategia creada. */
export function ImportStrategyButton() {
  const t = useT();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(null);

    try {
      const text = await file.text();
      let payload: unknown;
      try {
        payload = JSON.parse(text);
      } catch {
        setError(t("El archivo no es JSON válido."));
        return;
      }

      const response = await fetch("/api/strategies/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => null)) as
        | {
            ok?: boolean;
            strategyId?: string;
            error?: string;
            issues?: string[];
          }
        | null;

      if (!response.ok || !data?.ok || !data.strategyId) {
        setError(
          [data?.error ?? t("No se pudo importar."), ...(data?.issues ?? [])].join(
            " ",
          ),
        );
        return;
      }

      router.push(`/strategies/${data.strategyId}`);
      router.refresh();
    } catch {
      setError(t("Fallo de red al importar."));
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="flex flex-col items-start gap-1.5">
      <input
        ref={inputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(event) => void onFile(event.target.files?.[0])}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        className="rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent disabled:opacity-50"
      >
        {busy ? t("Importando…") : t("Importar JSON")}
      </button>
      {error && (
        <p className="max-w-xs text-[10px] leading-relaxed text-down">{error}</p>
      )}
    </div>
  );
}
