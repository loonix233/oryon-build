"use client";

import { useEffect, useState } from "react";
import { subscribeDashboard } from "@/lib/dashboard/client";
import type { DashboardPosition } from "@/lib/dashboard/types";
import { formatDateTime, formatNumber, formatPrice } from "@/lib/format";
import { useT } from "@/components/I18nProvider";

export function PositionsTable({ magic }: { magic?: number } = {}) {
  const t = useT();
  const [positions, setPositions] = useState<DashboardPosition[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [offlineAt, setOfflineAt] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    const unsubscribe = subscribeDashboard(
      (data, nextError) => {
        if (cancelled) return;
        if (data) {
          setPositions(data.positions);
          setOfflineAt(data.offline ? data.cachedAt ?? data.updatedAt : null);
          setError(null);
        } else if (nextError) {
          setError(t(nextError));
          setOfflineAt(null);
        }
        setLoading(false);
      },
      { magic },
    );

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [magic, t]);

  if (loading) {
    return (
      <div className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface">
        <header className="border-b border-line/70 px-4 py-3">
          <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            {t("Posiciones abiertas")}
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

  if (error && positions.length === 0) {
    return (
      <div className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface">
        <header className="border-b border-line/70 px-4 py-3">
          <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            {t("Posiciones abiertas")}
          </h3>
        </header>
        <div className="p-4 text-center text-[13px] text-down">{error}</div>
      </div>
    );
  }

  return (
    <div className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface">
      <header className="flex items-center justify-between gap-3 border-b border-line/70 px-4 py-3">
        <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
          {t("Posiciones abiertas")}
        </h3>
        <span className="font-mono text-[10px] text-muted/60">
          {offlineAt
            ? `${t("sin conexión")} · ${formatDateTime(new Date(offlineAt))}`
            : `${positions.length} ${
                positions.length === 1 ? t("posición") : t("posiciones")
              }`}
        </span>
      </header>

      {offlineAt && (
        <p className="border-b border-line/60 bg-surface-2/40 px-4 py-2 text-[10.5px] leading-relaxed text-muted">
          {t(
            "Mostrando la última posición guardada en este dispositivo. Los precios pueden estar desactualizados.",
          )}
        </p>
      )}

      {positions.length === 0 ? (
        <div className="p-8 text-center text-[13px] text-muted">
          {t("No hay posiciones abiertas")}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-[11px]" role="table">
            <thead>
              <tr className="border-b border-line/70 bg-surface-2/50">
                <th className="px-3 py-2 text-left font-mono text-[9px] uppercase tracking-[0.15em] text-muted">{t("Símbolo")}</th>
                <th className="px-3 py-2 text-left font-mono text-[9px] uppercase tracking-[0.15em] text-muted">{t("Tipo")}</th>
                <th className="px-3 py-2 text-right font-mono text-[9px] uppercase tracking-[0.15em] text-muted">{t("Vol")}</th>
                <th className="px-3 py-2 text-right font-mono text-[9px] uppercase tracking-[0.15em] text-muted">{t("Entrada")}</th>
                <th className="px-3 py-2 text-right font-mono text-[9px] uppercase tracking-[0.15em] text-muted">{t("Actual")}</th>
                <th className="px-3 py-2 text-right font-mono text-[9px] uppercase tracking-[0.15em] text-muted">{t("P&L")}</th>
                <th className="px-3 py-2 text-right font-mono text-[9px] uppercase tracking-[0.15em] text-muted">{t("P&L %")}</th>
                <th className="px-3 py-2 text-right font-mono text-[9px] uppercase tracking-[0.15em] text-muted">{t("SL")}</th>
                <th className="px-3 py-2 text-right font-mono text-[9px] uppercase tracking-[0.15em] text-muted">{t("TP")}</th>
                <th className="px-3 py-2 text-right font-mono text-[9px] uppercase tracking-[0.15em] text-muted">{t("Pips")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/50">
              {positions.map((pos) => (
                <PositionRow key={pos.ticket} position={pos} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function PositionRow({ position }: { position: DashboardPosition }) {
  const t = useT();
  const isBuy = position.type === "buy";
  const pnlPositive = position.unrealizedPnl >= 0;
  const pnlColor = pnlPositive ? "text-up" : "text-down";

  return (
    <tr className="hover:bg-surface-2/50 transition-colors">
      <td className="px-3 py-2 font-mono text-[11px] font-medium text-ink">
        {position.symbol}
      </td>
      <td className="px-3 py-2">
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-medium ${
            isBuy ? "bg-up/15 text-up border border-up/30" : "bg-down/15 text-down border border-down/30"
          }`}
        >
          {isBuy ? "●" : "●"} {isBuy ? t("Largo") : t("Corto")}
        </span>
      </td>
      <td className="px-3 py-2 text-right font-mono text-[11px] text-ink">
        {formatNumber(position.volume, 2)}
      </td>
      <td className="px-3 py-2 text-right font-mono text-[11px] text-ink">
        {formatPrice(position.priceOpen)}
      </td>
      <td className="px-3 py-2 text-right font-mono text-[11px] text-ink">
        {position.priceCurrent > 0 ? formatPrice(position.priceCurrent) : "—"}
      </td>
      <td className="px-3 py-2 text-right font-mono text-[11px] font-medium">
        <span className={pnlColor}>
          {position.unrealizedPnl >= 0 ? "+" : ""}{formatNumber(position.unrealizedPnl, 2)}
        </span>
      </td>
      <td className="px-3 py-2 text-right font-mono text-[11px]">
        <span className={pnlColor}>
          {position.unrealizedPnlPct >= 0 ? "+" : ""}{formatNumber(position.unrealizedPnlPct, 2)}%
        </span>
      </td>
      <td className="px-3 py-2 text-right font-mono text-[11px] text-muted/70">
        {position.sl > 0 ? formatPrice(position.sl) : "—"}
      </td>
      <td className="px-3 py-2 text-right font-mono text-[11px] text-muted/70">
        {position.tp > 0 ? formatPrice(position.tp) : "—"}
      </td>
      <td className="px-3 py-2 text-right font-mono text-[11px] text-muted/70">
        {position.pips !== 0 ? `${position.pips > 0 ? "+" : ""}${position.pips}` : "—"}
      </td>
    </tr>
  );
}