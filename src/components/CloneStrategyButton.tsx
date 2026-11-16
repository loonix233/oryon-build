"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/components/I18nProvider";
import { saveLabDraft } from "@/lib/strategy/draft";
import type { Strategy } from "@/lib/strategy/schema";

export function CloneStrategyButton({
  shareId,
  strategy,
  compact = false,
}: {
  shareId: string;
  strategy: Strategy;
  compact?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function clone() {
    if (busy || done) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/library/${shareId}/clone`, {
        method: "POST",
      });

      if ([401, 404, 422].includes(response.status)) {
        if (!saveLabDraft(strategy)) {
          setError(
            t("El navegador bloqueó el borrador. Abre el laboratorio e impórtalo."),
          );
          return;
        }
        router.push("/lab");
        return;
      }

      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; strategyId?: string; error?: string }
        | null;

      if (!response.ok || !payload?.ok || !payload.strategyId) {
        setError(payload?.error ?? t("No se pudo clonar la estrategia."));
        return;
      }

      setDone(true);
      router.push(`/strategies/${payload.strategyId}`);
      router.refresh();
    } catch {
      setError(t("Fallo de red al clonar la estrategia."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={() => void clone()}
        disabled={busy || done}
        className={`rounded-full font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
          compact
            ? "border border-accent/40 bg-accent/10 px-3 py-1.5 text-[11px] text-accent hover:bg-accent/15"
            : "bg-accent px-5 py-2.5 text-[12px] text-paper hover:bg-accent/90"
        }`}
      >
        {done ? t("Clonada") : busy ? t("Clonando…") : t("Clonar")}
      </button>
      {error && (
        <span className="max-w-[180px] text-[10px] leading-tight text-down">
          {error}
        </span>
      )}
    </div>
  );
}
