"use client";

import { useEffect, useState } from "react";
import { subscribeDashboard } from "@/lib/dashboard/client";
import type { PnLSummary } from "@/lib/dashboard/types";
import { formatNumber } from "@/lib/format";
import { formatMarginLevel } from "@/lib/dashboard/format";
import { useT } from "@/components/I18nProvider";

interface RiskMetricsProps {
  dailyLossLimitPct?: number;
  magic?: number;
}

export function RiskMetrics({ dailyLossLimitPct = 3, magic }: RiskMetricsProps) {
  const t = useT();
  const [summary, setSummary] = useState<PnLSummary | null>(null);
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
            {t("Métricas de riesgo")}
          </h3>
        </header>
        <div className="p-4 space-y-3">
          {[1, 2, 3].map((i) => (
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
            {t("Métricas de riesgo")}
          </h3>
        </header>
        <div className="p-4 text-center text-[13px] text-down">{error || t("No hay datos")}</div>
      </div>
    );
  }

  const { marginLevel, marginFree, exposurePct, dailyLossPct, dailyLossLimit,
    unrealizedPnlPct, equity, balance, margin, leverage, currency } = summary;

  // Risk level calculation
  const riskScore = calculateRiskScore(summary);
  const riskLevel = getRiskLevel(riskScore);

  return (
    <div className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface">
      <header className="flex items-center justify-between gap-2 border-b border-line/70 px-4 py-3">
        <h3 className="min-w-0 font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
          {t("Métricas de riesgo")}
        </h3>
        <RiskBadge level={riskLevel} />
      </header>

      <div className="p-4 space-y-4">
        {/* Risk Score */}
        <div className="text-center py-2">
          <div className={`font-mono text-[36px] font-bold ${getRiskColor(riskLevel)}`}>
            {riskScore}
          </div>
          <div className="font-mono text-[9px] uppercase tracking-[0.15em] text-muted mt-1 leading-tight">
            {t("Puntuación de riesgo (0-100)")}
          </div>
        </div>

        {/* Key risk indicators */}
        <div className="grid grid-cols-2 gap-2">
          <RiskIndicator
            label={t("Margen nivel")}
            value={formatMarginLevel(margin, marginLevel)}
            threshold={100}
            current={marginLevel}
            inverted // Lower is worse
          />
          <RiskIndicator
            label={t("Exposición")}
            value={`${formatNumber(exposurePct, 1)}%`}
            threshold={80}
            current={exposurePct}
          />
          <RiskIndicator
            label={t("Pérdida diaria")}
            value={`${formatNumber(dailyLossPct, 1)}%`}
            threshold={dailyLossLimit}
            current={dailyLossPct}
            inverted
          />
          <RiskIndicator
            label={t("P&L no realizado")}
            value={`${unrealizedPnlPct >= 0 ? "+" : ""}${formatNumber(unrealizedPnlPct, 2)}%`}
            threshold={10}
            current={Math.abs(unrealizedPnlPct)}
          />
        </div>

        {/* Account details */}
        <div className="pt-2 border-t border-line/50 space-y-2">
          <AccountDetailRow label={t("Balance")} value={`${formatNumber(balance, 2)} ${currency}`} />
          <AccountDetailRow label={t("Equity")} value={`${formatNumber(equity, 2)} ${currency}`} />
          <AccountDetailRow label={t("Margen usado")} value={`${formatNumber(margin, 2)} ${currency}`} />
          <AccountDetailRow label={t("Margen libre")} value={`${formatNumber(marginFree, 2)} ${currency}`} />
          <AccountDetailRow label={t("Apalancamiento")} value={`${leverage}:1`} />
        </div>

        {/* Risk warnings */}
        {riskWarnings(summary, t).length > 0 && (
          <div className="pt-2 border-t border-line/50">
            <h4 className="font-mono text-[9px] uppercase tracking-[0.15em] text-down mb-2">
              {t("Advertencias")}
            </h4>
            <ul className="space-y-1 text-[11px]">
              {riskWarnings(summary, t).map((warning, i) => (
                <li key={i} className="flex min-w-0 items-start gap-2 text-down">
                  <span className="flex-shrink-0 mt-0.5 w-1.5 h-1.5 rounded-full bg-down" />
                  <span className="min-w-0 break-words">{warning}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

function RiskBadge({ level }: { level: "low" | "medium" | "high" | "critical" }) {
  const t = useT();
  const styles = {
    low: "bg-up/15 text-up border-up/30",
    medium: "bg-accent-2/15 text-accent-2 border-accent-2/30",
    high: "bg-down/15 text-down border-down/30",
    critical: "bg-down/20 text-down border-down/50 animate-pulse",
  };
  const labels = { low: "Bajo", medium: "Medio", high: "Alto", critical: "Crítico" };

  return (
    <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[9px] font-medium ${styles[level]}`}>
      {t(labels[level])}
    </span>
  );
}

function RiskIndicator({
  label,
  value,
  threshold,
  current,
  inverted = false,
}: {
  label: string;
  value: string;
  threshold: number;
  current: number;
  inverted?: boolean;
}) {
  const t = useT();
  const isBad = inverted ? current > threshold : current < threshold;
  const isWarning = inverted
    ? current > threshold * 0.7
    : current < threshold * 1.3 && current > threshold * 0.7;

  return (
    <div className="min-w-0 p-3 rounded-lg border border-line/50 bg-surface-2/30">
      <div className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted mb-1 leading-tight break-words">
        {label}
      </div>
      <div className={`font-mono text-[13px] font-medium leading-tight break-words ${isBad ? "text-down" : isWarning ? "text-accent-2" : "text-up"}`}>
        {value}
      </div>
      <div className="mt-1.5 h-1.5 rounded-full bg-surface overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            isBad ? "bg-down" : isWarning ? "bg-accent-2" : "bg-up"
          }`}
          style={{ width: `${Math.min(100, (current / Math.max(threshold, 1)) * 100)}%` }}
        />
      </div>
      <div className="font-mono text-[8.5px] text-muted/70 mt-1 text-right leading-tight">
        {t("Límite:")} {threshold}{inverted ? t("% máx") : t("% mín")}
      </div>
    </div>
  );
}

function AccountDetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 text-[11px]">
      <span className="min-w-0 truncate text-muted">{label}</span>
      <span className="shrink-0 text-right font-mono text-ink">{value}</span>
    </div>
  );
}

function calculateRiskScore(summary: PnLSummary): number {
  let score = 100;

  // Margin level only matters when there is margin in use.
  if (summary.margin > 0) {
    if (summary.marginLevel < 500) score -= 30;
    else if (summary.marginLevel < 1000) score -= 15;
    else if (summary.marginLevel < 2000) score -= 5;
  }

  // Exposure (80%+ is risky)
  if (summary.exposurePct > 80) score -= 25;
  else if (summary.exposurePct > 60) score -= 10;

  // Daily loss (at limit is very bad)
  if (summary.dailyLossPct >= summary.dailyLossLimit) score -= 30;
  else if (summary.dailyLossPct > summary.dailyLossLimit * 0.7) score -= 15;

  // Unrealized P&L (large drawdown)
  if (summary.unrealizedPnlPct < -10) score -= 20;
  else if (summary.unrealizedPnlPct < -5) score -= 10;

  return Math.max(0, Math.round(score));
}

function getRiskLevel(score: number): "low" | "medium" | "high" | "critical" {
  if (score >= 80) return "low";
  if (score >= 60) return "medium";
  if (score >= 40) return "high";
  return "critical";
}

function getRiskColor(level: "low" | "medium" | "high" | "critical"): string {
  switch (level) {
    case "low": return "text-up";
    case "medium": return "text-accent-2";
    case "high": return "text-down";
    case "critical": return "text-down";
  }
}

function riskWarnings(
  summary: PnLSummary,
  t: (key: string) => string,
): string[] {
  const warnings: string[] = [];

  if (summary.margin > 0 && summary.marginLevel < 500) {
    warnings.push(
      `${t("Nivel de margen crítico")} (${summary.marginLevel.toFixed(0)}%) - ${t("riesgo de margin call")}`,
    );
  } else if (summary.margin > 0 && summary.marginLevel < 1000) {
    warnings.push(
      `${t("Nivel de margen bajo")} (${summary.marginLevel.toFixed(0)}%) - ${t("vigilar posiciones")}`,
    );
  }

  if (summary.exposurePct > 80) {
    warnings.push(
      `${t("Exposición muy alta")} (${summary.exposurePct.toFixed(1)}%) - ${t("reducir tamaño")}`,
    );
  } else if (summary.exposurePct > 60) {
    warnings.push(
      `${t("Exposición elevada")} (${summary.exposurePct.toFixed(1)}%)`,
    );
  }

  if (summary.dailyLossPct >= summary.dailyLossLimit) {
    warnings.push(
      `${t("Límite de pérdida diaria alcanzado")} (${summary.dailyLossPct.toFixed(1)}%)`,
    );
  } else if (summary.dailyLossPct > summary.dailyLossLimit * 0.7) {
    warnings.push(
      `${t("Cerca del límite diario")} (${summary.dailyLossPct.toFixed(1)}% / ${summary.dailyLossLimit}%)`,
    );
  }

  if (summary.unrealizedPnlPct < -10) {
    warnings.push(
      `${t("Drawdown no realizado significativo")} (${summary.unrealizedPnlPct.toFixed(1)}%)`,
    );
  }

  return warnings;
}