"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { MAX_COMPARISON_RUNS } from "@/lib/compare";
import { formatPct } from "@/lib/format";
import { useT } from "@/components/I18nProvider";

export interface PickerRun {
  id: string;
  version: number;
  label: string;
  detail: string;
  netProfitPct: number;
  totalTrades: number;
}

export function ComparePicker({
  strategyId,
  runs,
  selected,
}: {
  strategyId: string;
  runs: PickerRun[];
  selected: string[];
}) {
  const t = useT();
  const router = useRouter();
  const [picked, setPicked] = useState<string[]>(selected);

  const toggle = (id: string) => {
    setPicked((current) => {
      if (current.includes(id)) {
        return current.filter((item) => item !== id);
      }
      if (current.length >= MAX_COMPARISON_RUNS) return current;
      return [...current, id];
    });
  };

  const apply = () => {
    const query = picked
      .map((id) => `r=${encodeURIComponent(id)}`)
      .join("&");
    router.push(`/strategies/${strategyId}/comparar?${query}`);
  };

  return (
    <section className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 px-5 py-3.5">
        <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
          {t("Ejecuciones")}
        </h2>
        <span className="font-mono text-[10px] tracking-wide text-muted/70">
          {picked.length}/{MAX_COMPARISON_RUNS} {t("seleccionadas")}
        </span>
      </header>

      <ul className="max-h-72 divide-y divide-line/60 overflow-y-auto">
        {runs.map((run) => {
          const checked = picked.includes(run.id);
          const disabled =
            !checked && picked.length >= MAX_COMPARISON_RUNS;

          return (
            <li key={run.id}>
              <label
                className={`flex cursor-pointer items-center gap-3 px-5 py-3 transition ${
                  disabled
                    ? "cursor-not-allowed opacity-40"
                    : "hover:bg-surface-2/60"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={disabled}
                  onChange={() => toggle(run.id)}
                  className="h-3.5 w-3.5 accent-[#1c4a3a]"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-[12px] text-ink">
                    {t(run.label)}
                  </span>
                  <span className="mt-0.5 block font-mono text-[10px] text-muted">
                    {run.detail}
                  </span>
                </span>
                <span className="shrink-0 text-right font-mono text-[11px]">
                  <span
                    className={
                      run.netProfitPct >= 0 ? "text-up" : "text-down"
                    }
                  >
                    {formatPct(run.netProfitPct)}
                  </span>
                  <span className="mt-0.5 block text-[10px] text-muted">
                    {run.totalTrades} {t("ops")}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      <div className="flex items-center justify-between gap-3 border-t border-line/70 px-5 py-3">
        <p className="text-[11px] leading-relaxed text-muted">
          {t("Hasta")} {MAX_COMPARISON_RUNS} {t("curvas a la vez.")}
        </p>
        <button
          type="button"
          onClick={apply}
          disabled={picked.length === 0}
          className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-40"
        >
          {t("Comparar")}
        </button>
      </div>
    </section>
  );
}
