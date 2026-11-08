"use client";

import { useEffect, useState } from "react";
import { subscribeDashboard } from "@/lib/dashboard/client";
import type { PnLSummary as PnLSummaryData } from "@/lib/dashboard/types";
import { formatNumber } from "@/lib/format";
import { formatMarginLevel } from "@/lib/dashboard/format";
import { useT } from "@/components/I18nProvider";

interface PnLSummaryProps {
  dailyLossLimitPct?: number;
  magic?: number;
}

export function PnLSummary({ dailyLossLimitPct = 3, magic }: PnLSummaryProps) {
  const t = useT();
  const [summary, setSummary] = useState<PnLSummaryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const unsubscribe = subscribeDashboard(
      (data, nextError) => {
        if (cancelled) return;
        if (data) {
          setSummary(data.summary);
          setError(null);
        } else if (nextError) {
          setError(t(nextError));
        }
        setLoading(false);
      },
      { intervalMs: 5000, magic, dailyLossLimitPct },
    );

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [dailyLossLimitPct, magic, t]);

  if (loading) {
    return (
      <div className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface">
        <header className="border-b border-line/70 px-4 py-3">
          <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            {t("Resumen P&L")}
          </h3>
        </header>
        <div className="p-4 space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-10 animate-pulse rounded bg-surface-2/60" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface">
        <header className="border-b border-line/70 px-4 py-3">
          <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            {t("Resumen P&L")}
          </h3>
        </header>
        <div className="p-4 text-center text-[13px] text-down">{error || t("No hay datos")}</div>
      </div>
    );
  }

  const { equity, balance, unrealizedPnl, unrealizedPnlPct, realizedToday, realizedWeek,
    dailyLossLimit, dailyLossPct, dailyLossHit, marginLevel, marginFree, exposurePct,
    openPositions, totalVolume } = summary;

  const totalPnl = unrealizedPnl + realizedToday;
  const totalPnlPct = balance > 0 ? (totalPnl / balance) * 100 : 0;
  const isTotalPositive = totalPnl >= 0;

  return (
    <div className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface">
      <header className="flex items-center justify-between gap-2 border-b border-line/70 px-4 py-3">
        <h3 className="min-w-0 font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
          {t("Resumen P&L")}
        </h3>
        {dailyLossHit && (
          <span className="shrink-0 rounded-full border border-down/50 bg-down/10 px-2.5 py-1 text-[9px] font-medium text-down">
            {t("Límite diario alcanzado")}
          </span>
        )}
      </header>

      <div className="p-4 space-y-4">
        {/* Main metrics row */}
        <div className="grid grid-cols-2 gap-2">
          <MetricCard
            label={t("Equity")}
            value={formatNumber(equity, 2)}
            sublabel={`${formatNumber(balance, 2)} ${t("balance")}`}
          />
          <MetricCard
            label={t("P&L Total (día)")}
            value={`${isTotalPositive ? "+" : ""}${formatNumber(totalPnl, 2)}`}
            sublabel={`${isTotalPositive ? "+" : ""}${formatNumber(totalPnlPct, 2)}%`}
            valueClass={isTotalPositive ? "text-up" : "text-down"}
          />
          <MetricCard
            label={t("No realizado")}
            value={`${unrealizedPnl >= 0 ? "+" : ""}${formatNumber(unrealizedPnl, 2)}`}
            sublabel={`${unrealizedPnlPct >= 0 ? "+" : ""}${formatNumber(unrealizedPnlPct, 2)}%`}
            valueClass={unrealizedPnl >= 0 ? "text-up" : "text-down"}
          />
          <MetricCard
            label={t("Realizado (hoy)")}
            value={`${realizedToday >= 0 ? "+" : ""}${formatNumber(realizedToday, 2)}`}
            sublabel={`${realizedWeek >= 0 ? "+" : ""}${formatNumber(realizedWeek, 2)} ${t("esta semana")}`}
            valueClass={realizedToday >= 0 ? "text-up" : "text-down"}
          />
        </div>

        {/* Daily loss limit progress */}
        <div className="pt-2">
          <div className="flex items-center justify-between gap-2 text-[10.5px] mb-1.5">
            <span className="min-w-0 break-words text-muted">{t("Límite pérdida diaria")}</span>
            <span className={`shrink-0 text-right font-mono ${dailyLossHit ? "text-down" : "text-ink"}`}>
              {formatNumber(dailyLossPct, 1)}% / {dailyLossLimit}%
            </span>
          </div>
          <div className="h-2 rounded-full bg-surface-2 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                dailyLossHit ? "bg-down" : dailyLossPct > dailyLossLimit * 0.7 ? "bg-accent-2" : "bg-up"
              }`}
              style={{ width: `${Math.min(100, (dailyLossPct / dailyLossLimit) * 100)}%` }}
            />
          </div>
        </div>

        {/* Secondary metrics */}
        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-line/50">
          <div className="min-w-0 text-center">
            <div className="font-mono text-[15px] text-ink">{formatMarginLevel(summary.margin, marginLevel)}</div>
            <div className="font-mono text-[8px] uppercase tracking-[0.06em] leading-tight text-muted break-words">{t("Nivel margen")}</div>
          </div>
          <div className="min-w-0 text-center border-x border-line/50">
            <div className="font-mono text-[15px] text-ink">{formatNumber(marginFree, 0)}</div>
            <div className="font-mono text-[8px] uppercase tracking-[0.06em] leading-tight text-muted break-words">{t("Margen libre")}</div>
          </div>
          <div className="min-w-0 text-center">
            <div className="font-mono text-[15px] text-ink">{formatNumber(exposurePct, 1)}%</div>
            <div className="font-mono text-[8px] uppercase tracking-[0.06em] leading-tight text-muted break-words">{t("Exposición")}</div>
          </div>
        </div>

        {/* Position stats */}
        <div className="flex items-center justify-between gap-2 text-[10.5px] pt-2 border-t border-line/50">
          <span className="min-w-0 break-words text-muted">
            {openPositions} {t("pos ·")} {formatNumber(totalVolume, 2)} {t("vol")}
          </span>
          <span className="shrink-0 font-mono text-right text-ink">{formatNumber(summary.realizedMonth, 2)} {t("mes")}</span>
        </div>
      </div>
    </div>
  );
}

function MetricCard({
  label,
  value,
  sublabel,
  valueClass = "text-ink",
}: {
  label: string;
  value: string;
  sublabel: string;
  valueClass?: string;
}) {
  return (
    <div className="p-3 rounded-lg border border-line/50 bg-surface-2/30">
      <div className="font-mono text-[8px] uppercase tracking-[0.06em] text-muted mb-1 leading-tight break-words">
        {label}
      </div>
      <div className={`font-mono text-[13px] font-medium leading-tight break-words ${valueClass}`}>
        {value}
      </div>
      <div className="font-mono text-[9.5px] text-muted/70 mt-0.5 leading-tight break-words">
        {sublabel}
      </div>
    </div>
  );
}