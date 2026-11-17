"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ImportStrategyErrorDialog,
  type ImportProblem,
} from "@/components/ImportStrategyErrorDialog";
import { useT } from "@/components/I18nProvider";

/** Importa un JSON exportado por Oryon y abre la estrategia creada. */
export function ImportStrategyButton() {
  const t = useT();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ImportProblem | null>(null);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setProblem(null);

    try {
      let text: string;
      try {
        text = await file.text();
      } catch {
        setProblem({
          fileName: file.name,
          message: t("No se pudo leer el archivo."),
          issues: [],
        });
        return;
      }

      let payload: unknown;
      try {
        payload = JSON.parse(text);
      } catch {
        setProblem({
          fileName: file.name,
          message: t("El archivo no es JSON válido."),
          issues: [],
        });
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
        setProblem({
          fileName: file.name,
          message: data?.error ?? t("No se pudo importar."),
          issues: data?.issues ?? [],
        });
        return;
      }

      router.push(`/strategies/${data.strategyId}`);
      router.refresh();
    } catch {
      setProblem({
        fileName: file.name,
        message: t("Fallo de red al importar."),
        issues: [],
      });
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
      <ImportStrategyErrorDialog
        problem={problem}
        onClose={() => setProblem(null)}
      />
    </div>
  );
}
