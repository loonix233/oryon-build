"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EquityChart } from "@/components/EquityChart";
import { useT } from "@/components/I18nProvider";
import type { DemoBacktestResult } from "@/lib/demo/backtest";
import { formatNumber, formatPct } from "@/lib/format";
import { saveLabDraft } from "@/lib/strategy/draft";

interface PresetMeta {
  key: string;
  label: string;
  tagline: string;
}

export function InteractiveDemo({
  initial,
  presets,
}: {
  initial: DemoBacktestResult;
  presets: PresetMeta[];
}) {
  const t = useT();
  const router = useRouter();
  const [demo, setDemo] = useState(initial);
  const [selected, setSelected] = useState<string>(initial.key);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadDemo(key: string) {
    if (busy || key === selected) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/demo?preset=${encodeURIComponent(key)}`, {
        cache: "no-store",
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; demo?: DemoBacktestResult; error?: string }
        | null;
      if (!response.ok || !payload?.ok || !payload.demo) {
        setError(payload?.error ?? t("No se pudo ejecutar la demo."));
        return;
      }
      setDemo(payload.demo);
      setSelected(key);
    } catch {
      setError(t("Fallo de red al ejecutar la demo."));
    } finally {
      setBusy(false);
    }
  }

  function openInLab() {
    const saved = saveLabDraft(demo.strategy);
    if (!saved) {
      setError(t("El navegador bloqueó el borrador. Descarga el JSON e impórtalo."));
      return;
    }
    router.push("/lab");
  }

  const metrics = demo.metrics;
  const positive = metrics.netProfitPct >= 0;

  return (
    <div className="relative">
      <div className="absolute -inset-6 -z-10 rounded-[2rem] bg-accent/[0.06] blur-2xl" />

      <div className="card-shadow min-h-[860px] rounded-2xl border border-line bg-surface p-5 sm:min-h-[710px] lg:min-h-[743px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-accent">
              {t("demo sin registro")}
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.12em] ${
                demo.source === "real"
                  ? "border-up/30 bg-up/5 text-up"
                  : "border-accent-2/30 bg-accent-2/5 text-accent-2"
              }`}
            >
              {demo.source === "real" ? t("datos reales") : t("sintéticos")}
            </span>
          </div>
          <span className="font-mono text-[9px] text-muted/60">
            {demo.symbol} · {demo.timeframe} ·{" "}
            {demo.barsUsed.toLocaleString("es-ES")} {t("velas")}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {presets.map((preset) => (
            <button
              key={preset.key}
              type="button"
              onClick={() => void loadDemo(preset.key)}
              disabled={busy}
              className={`rounded-full border px-2.5 py-1 text-[10px] transition ${
                selected === preset.key
                  ? "border-accent/50 bg-accent/10 text-accent"
                  : "border-line text-muted hover:text-ink"
              } disabled:opacity-50`}
              title={preset.tagline}
            >
              {t(preset.label)}
            </button>
          ))}
        </div>

        <div className={busy ? "pointer-events-none mt-4 opacity-50" : "mt-4"}>
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                {t(demo.strategyName)}
              </p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
                {t(demo.tagline)}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">
                {t("retorno neto")}
              </p>
              <p
                className={`mt-0.5 font-mono text-[26px] leading-none ${
                  positive ? "text-up" : "text-down"
                }`}
              >
                {formatPct(metrics.netProfitPct)}
              </p>
            </div>
          </div>

          <div className="mt-4">
            <EquityChart
              points={demo.equityCurve}
              initialEquity={demo.initialEquity}
              benchmark={demo.benchmarkEquityCurve}
              seriesLabel="demo"
              title="Curva de la demo"
            />
          </div>

          <div className="mt-3 grid grid-cols-3 gap-px overflow-hidden rounded-lg bg-line/70">
            {[
              {
                label: t("dd máx."),
                value: `${formatNumber(metrics.maxDrawdownPct)}%`,
              },
              {
                label: t("win rate"),
                value: `${formatNumber(metrics.winRatePct, 1)}%`,
              },
              {
                label: t("operaciones"),
                value: String(metrics.totalTrades),
              },
            ].map((metric) => (
              <div key={metric.label} className="bg-surface px-3 py-2.5">
                <p className="text-[8.5px] uppercase tracking-[0.14em] text-muted">
                  {metric.label}
                </p>
                <p className="mt-1 font-mono text-[12px] text-ink">
                  {metric.value}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-3 rounded-lg border border-line/70 bg-surface-2/40 px-3 py-2.5">
            <p className="text-[10.5px] leading-relaxed text-muted">
              {demo.explanation.points[0]}
            </p>
            <details className="mt-1.5">
              <summary className="cursor-pointer font-mono text-[9px] uppercase tracking-[0.12em] text-accent marker:content-none">
                {t("leer la explicación completa")}
              </summary>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-[10.5px] leading-relaxed text-muted">
                {demo.explanation.points.slice(1).map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
              <p className="mt-2 text-[10px] leading-relaxed text-muted/70">
                {demo.explanation.disclaimer}
              </p>
            </details>
          </div>

          {demo.warnings.length > 0 && (
            <p className="mt-2 text-[10px] leading-relaxed text-accent-2">
              {demo.warnings[0]}
            </p>
          )}

          {error && (
            <p className="mt-2 text-[10.5px] leading-relaxed text-down">
              {error}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openInLab}
              className="rounded-full bg-accent px-4 py-2 text-[11px] font-medium text-paper transition hover:bg-accent/90"
            >
              {t("Probar esto en el laboratorio")}
            </button>
            <Link
              href="/biblioteca"
              className="rounded-full border border-line px-4 py-2 text-[11px] text-muted transition hover:text-ink"
            >
              {t("Explorar biblioteca")}
            </Link>
            <span className="font-mono text-[9px] text-muted/60">
              {t("sin registro")}
            </span>
          </div>
        </div>

        {busy && (
          <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.14em] text-accent">
            {t("ejecutando backtest…")}
          </p>
        )}
      </div>
    </div>
  );
}
