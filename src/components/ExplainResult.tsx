"use client";

import { useState } from "react";
import type { BacktestResult } from "@/lib/backtest/types";
import { explainBacktest } from "@/lib/backtest/explain";
import { useT } from "@/components/I18nProvider";

const TONE = {
  positive: "border-up/30 bg-up/[0.04]",
  caution: "border-accent-2/30 bg-accent-2/[0.04]",
  negative: "border-down/30 bg-down/[0.04]",
} as const;

/** Traduce las métricas a lenguaje llano, sin IA ni llamadas externas. */
export function ExplainResult({ result }: { result: BacktestResult }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const explanation = explainBacktest(result);

  return (
    <section className={`rounded-xl border p-4 ${TONE[explanation.tone]}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted/70">
            {t("Lectura rápida")}
          </p>
          <p className="mt-0.5 font-display text-[18px] text-ink">
            {t(explanation.title)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen((current) => !current)}
          className="rounded-full border border-line bg-surface px-4 py-1.5 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
        >
          {open ? t("Ocultar explicación") : t("Explícame este resultado")}
        </button>
      </div>

      {open && (
        <div className="mt-4 border-t border-line/60 pt-3">
          <ul className="space-y-2 text-[12px] leading-relaxed text-ink/80">
            {explanation.points.map((point) => (
              <li key={point} className="flex gap-2">
                <span className="mt-[0.45em] h-1 w-1 shrink-0 rounded-full bg-accent" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[10px] leading-relaxed text-muted/70">
            {t(explanation.disclaimer)}
          </p>
        </div>
      )}
    </section>
  );
}
