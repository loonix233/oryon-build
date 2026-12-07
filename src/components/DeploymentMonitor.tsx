"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatDateTime, formatNumber, formatPct } from "@/lib/format";
import { useT } from "@/components/I18nProvider";
import { Mt5HelpDialog } from "@/components/Mt5HelpDialog";
import { DeploymentTimingCard } from "@/components/DeploymentTimingCard";
import { DeploymentSettingsDialog } from "@/components/DeploymentSettingsDialog";
import type { Strategy } from "@/lib/strategy/schema";

export interface DeploymentView {
  id: string;
  status: "stopped" | "running" | "error";
  mode: "dry" | "live";
  symbol: string;
  timeframe: string;
  description: string;
  magic: number;
  riskPct: number;
  direction: "auto" | "long" | "short";
  entryMode: "signal" | "everyCandle";
  lossTimeStopBars: number;
  sizingMode: "equityPct" | "fixedAmount" | "fixedLots";
  fixedAmount: number;
  fixedLots: number;
  maxOpenPositions: number;
  closeAtR: number;
  stopLossX: number;
  maxDailyLossPct: number;
  allowReal: boolean;
  /** Filtro horario propio; null = usa el de la estrategia. */
  timeFilter: {
    enabled: boolean;
    days?: number[];
    startHourUtc?: number;
    endHourUtc?: number;
    sessions?: string[];
  } | null;
  strategyId: string;
  strategyName: string;
  versionId: string;
  version: number;
  lastTickAt: string | null;
  lastError: string;
  lastDecision: string;
  startedAt: string | null;
  stoppedAt: string | null;
  createdAt: string;
  equity: number | null;
  balance: number | null;
  openPnl: number | null;
  openOrders: number;
  closedPnl: number;
  closedTrades: number;
  closedWins: number;
  events: Array<{
    id: string;
    level: string;
    message: string;
    createdAt: string;
  }>;
  orders: Array<{
    id: string;
    ticket: string;
    side: string;
    volume: number;
    entryPrice: number;
    exitPrice: number | null;
    sl: number | null;
    tp: number | null;
    pnl: number | null;
    status: string;
    reason: string;
    openedAt: string;
    closedAt: string | null;
  }>;
  snapshots: Array<{
    id: string;
    equity: number;
    balance: number;
    openPnl: number;
    createdAt: string;
  }>;
}

const POLL_MS = 5_000;

/**
 * Fallos que se resuelven conectando MetaTrader 5. Cuando aparecen, además del
 * aviso se abre la guía con la descarga y el botón de reinicio.
 */
const MT5_CONNECTION_ERROR =
  /puente|bridge|ECONNREFUSED|no está escuchando|MetaTrader|MT5/i;

function money(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return formatNumber(value, digits);
}

function statusLabel(status: DeploymentView["status"]): string {
  if (status === "running") return "en marcha";
  if (status === "error") return "detenido por error";
  return "detenido";
}

function statusClass(status: DeploymentView["status"]): string {
  if (status === "running") return "border-up/40 bg-up/10 text-up";
  if (status === "error") return "border-down/40 bg-down/10 text-down";
  return "border-line bg-surface-2 text-muted";
}

function EquitySparkline({ snapshots }: { snapshots: DeploymentView["snapshots"] }) {
  const t = useT();
  const values = snapshots.map((row) => row.equity).filter(Number.isFinite);
  if (values.length < 2) {
    return (
      <div className="flex h-16 items-center justify-center rounded-lg border border-dashed border-line text-[10px] text-muted/70">
        {t("Sin datos de equity todavía")}
      </div>
    );
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const width = 100;
  const height = 100;
  const points = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * width;
      const y = height - ((value - min) / span) * height;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");
  const rising = values[values.length - 1] >= values[0];

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="h-20 w-full"
        aria-hidden="true"
      >
        <polyline
          points={points}
          fill="none"
          stroke={rising ? "var(--color-up)" : "var(--color-down)"}
          strokeWidth="1.4"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="mt-1 flex justify-between font-mono text-[9px] text-muted/70">
        <span>{t("mín")} {money(min)}</span>
        <span>{t("máx")} {money(max)}</span>
      </div>
    </div>
  );
}

export function DeploymentMonitor({ initial }: { initial: DeploymentView }) {
  const t = useT();
  const router = useRouter();
  const [data, setData] = useState<DeploymentView>(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [auto, setAuto] = useState(true);
  const [mt5Help, setMt5Help] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [stats, setStats] = useState<{
    netProfitPct: number;
    maxDrawdownPct: number;
    winRatePct: number;
    wins: number;
    totalTrades: number;
    profitFactor: number | null;
    sharpe: number | null;
    expectancyPct: number;
    exposurePct: number;
    totalCosts: number;
    benchmark?: { returnPct: number } | null;
  } | null>(null);
  const [statsMeta, setStatsMeta] = useState<{
    provider: string;
    bars: number;
    at: Date;
  } | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState("");
  const [statsNonce, setStatsNonce] = useState(0);
  const [orderQuery, setOrderQuery] = useState("");
  const [eventQuery, setEventQuery] = useState("");
  const inFlight = useRef(false);
  const retry = useRef<{ action: string; body: Record<string, unknown> } | null>(
    null,
  );

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const response = await fetch(`/api/live/deployments/${initial.id}`, {
        cache: "no-store",
      });
      const payload = await response.json();
      if (response.ok && payload.ok) {
        setData(payload.deployment as DeploymentView);
      }
    } catch {
      // El siguiente ciclo reintenta.
    } finally {
      inFlight.current = false;
    }
  }, [initial.id]);

  useEffect(() => {
    if (!auto) return;
    const timer = setInterval(() => void refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [auto, refresh]);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      setStatsLoading(true);
      setStatsError("");
      try {
        const response = await fetch(
          `/api/live/deployments/${data.id}/preview`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify({
              symbol: data.symbol,
              timeframe: data.timeframe,
              direction: data.direction,
              closeAtR: data.closeAtR,
            }),
          },
        );
        const payload = (await response.json().catch(() => null)) as {
          ok?: boolean;
          metrics?: {
            netProfitPct: number;
            maxDrawdownPct: number;
            winRatePct: number;
            wins: number;
            totalTrades: number;
            profitFactor: number | null;
            sharpe: number | null;
            expectancyPct: number;
            exposurePct: number;
            totalCosts: number;
            benchmark?: { returnPct: number } | null;
          };
          barsUsed?: number;
          provider?: string;
          error?: string;
        } | null;
        if (!response.ok || !payload?.ok || !payload.metrics) {
          throw new Error(
            payload?.error ?? t("No se pudo calcular la rentabilidad."),
          );
        }
        if (controller.signal.aborted) return;
        setStats(payload.metrics);
        setStatsMeta({
          provider: payload.provider ?? "",
          bars: payload.barsUsed ?? 0,
          at: new Date(),
        });
      } catch (cause) {
        if (controller.signal.aborted) return;
        setStats(null);
        setStatsError(
          cause instanceof Error
            ? cause.message
            : t("No se pudo calcular la rentabilidad."),
        );
      } finally {
        if (!controller.signal.aborted) setStatsLoading(false);
      }
    })();
    return () => controller.abort();
  }, [
    data.id,
    data.versionId,
    data.symbol,
    data.timeframe,
    data.direction,
    data.closeAtR,
    statsNonce,
    t,
  ]);

  const act = async (action: string, body: Record<string, unknown>) => {
    setBusy(action);
    setError("");
    retry.current = null;
    try {
      const path =
        action === "tick"
          ? `/api/live/deployments/${data.id}/tick`
          : `/api/live/deployments/${data.id}`;
      const response = await fetch(path, {
        method: action === "tick" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        const message = String(payload.error ?? t("La acción no se pudo completar."));
        setError(message);
        // Sin MT5 no hay nada que iniciar: se ofrece la guía de conexión.
        if (MT5_CONNECTION_ERROR.test(message)) {
          retry.current = { action, body };
          setMt5Help(true);
        }
        return;
      }
      if (payload.deployment) setData(payload.deployment as DeploymentView);
    } catch {
      setError(t("La acción no se pudo completar."));
    } finally {
      setBusy(null);
    }
  };

  const handleMt5Ready = () => {
    setError("");
    const pending = retry.current;
    retry.current = null;
    if (pending) {
      // Ya hay conexión: repetimos lo que el usuario intentaba hacer.
      void act(pending.action, pending.body);
      return;
    }
    void refresh();
  };

  const openNow = async (side: "long" | "short") => {
    const count = Math.max(1, data.maxOpenPositions);
    const label = side === "long" ? "compra" : "venta";
    if (
      !window.confirm(
        `¿Abrir ${count} operaciones de ${label} en ${data.symbol} con la configuración actual?`,
      )
    ) {
      return;
    }
    setBusy(`open-${side}`);
    setError("");
    try {
      const response = await fetch(
        `/api/live/deployments/${data.id}/open`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ side, count }),
        },
      );
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; opened?: number; error?: string }
        | null;
      if (!response.ok || !payload?.ok) {
        setError(payload?.error ?? t("No se pudo abrir la operación."));
        return;
      }
      await refresh();
    } catch {
      setError(t("No se pudo abrir la operación."));
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!window.confirm("¿Borrar este despliegue y su historial local?")) return;
    setBusy("delete");
    setError("");
    try {
      const response = await fetch(`/api/live/deployments/${data.id}`, {
        method: "DELETE",
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setError(payload.error ?? "No se pudo borrar el despliegue.");
        return;
      }
      router.push("/operar");
    } catch {
      setError(t("No se pudo borrar el despliegue."));
    } finally {
      setBusy(null);
    }
  };

  const connectionError = MT5_CONNECTION_ERROR.test(error || data.lastError);
  const openOrders = data.orders.filter((order) => order.status === "open");
  const orderNeedle = orderQuery.trim().toLowerCase();
  const visibleOrders = orderNeedle
    ? data.orders.filter((order) =>
        [
          order.ticket,
          order.side,
          order.status,
          order.reason,
          order.volume,
          order.entryPrice,
          order.exitPrice ?? "",
          formatDateTime(new Date(order.openedAt)),
        ]
          .join(" ")
          .toLowerCase()
          .includes(orderNeedle),
      )
    : data.orders;
  const eventNeedle = eventQuery.trim().toLowerCase();
  const visibleEvents = eventNeedle
    ? data.events.filter((event) =>
        [event.level, event.message, formatDateTime(new Date(event.createdAt))]
          .join(" ")
          .toLowerCase()
          .includes(eventNeedle),
      )
    : data.events;
  const definition = (
    data as unknown as { version?: { definition?: Strategy } }
  ).version?.definition;
  const effectiveTimeFilter = (data.timeFilter ??
    definition?.timeFilter ??
    null) as Strategy["timeFilter"] | null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <span
          className={`rounded-full border px-3 py-1 font-mono text-[9px] uppercase tracking-[0.16em] ${statusClass(
            data.status,
          )}`}
        >
          {statusLabel(data.status)}
        </span>
        <span
          className={`rounded-full border px-3 py-1 font-mono text-[9px] uppercase tracking-[0.16em] ${
            data.mode === "live"
              ? data.allowReal
                ? "border-down/40 bg-down/10 text-down"
                : "border-accent/40 bg-accent/10 text-accent"
              : "border-line bg-surface-2 text-muted"
          }`}
        >
          {data.mode === "live"
            ? data.allowReal
              ? t("órdenes reales")
              : t("cuenta demo")
            : t("simulación")}
        </span>
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
          {data.symbol} · {data.timeframe} {t("· magic")} {data.magic}
        </span>
        <label className="ml-auto flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-muted">
          <input
            type="checkbox"
            checked={auto}
            onChange={(event) => setAuto(event.target.checked)}
          />
          {t("actualizar")}
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {data.status === "running" ? (
          <>
            <button
              type="button"
              onClick={() => void act("stop", { action: "stop" })}
              disabled={busy !== null}
              className="rounded-full border border-line bg-surface px-4 py-2 text-[12px] text-ink transition hover:border-down/40 hover:text-down disabled:opacity-40"
            >
              {busy === "stop" ? t("Deteniendo…") : t("Detener")}
            </button>
            <button
              type="button"
              onClick={() =>
                void act("stop", { action: "stop", closePosition: true })
              }
              disabled={busy !== null}
              className="rounded-full border border-down/40 bg-down/5 px-4 py-2 text-[12px] text-down transition hover:bg-down/10 disabled:opacity-40"
            >
              {busy === "stop" ? t("Deteniendo…") : t("Detener y cerrar")}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => void act("start", { action: "start" })}
            disabled={busy !== null}
            className="rounded-full bg-accent px-4 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-40"
          >
            {busy === "start" ? t("Iniciando…") : t("Iniciar")}
          </button>
        )}
        <button
          type="button"
          onClick={() => void act("tick", {})}
          disabled={busy !== null}
          className="rounded-full border border-line bg-surface px-4 py-2 text-[12px] text-muted transition hover:text-ink disabled:opacity-40"
        >
          {busy === "tick" ? t("Evaluando…") : t("Ciclo manual")}
        </button>
        {data.status === "running" && (
          <>
            <button
              type="button"
              onClick={() => void openNow("long")}
              disabled={busy !== null}
              className="rounded-full border border-up/40 bg-up/10 px-4 py-2 text-[12px] font-medium text-up transition hover:bg-up/15 disabled:opacity-40"
            >
              {busy === "open-long" ? t("Abriendo…") : t("Abrir compra")}
            </button>
            <button
              type="button"
              onClick={() => void openNow("short")}
              disabled={busy !== null}
              className="rounded-full border border-down/40 bg-down/10 px-4 py-2 text-[12px] font-medium text-down transition hover:bg-down/15 disabled:opacity-40"
            >
              {busy === "open-short" ? t("Abriendo…") : t("Abrir venta")}
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full border border-accent/45 bg-accent/10 px-4 py-2 text-[12px] font-medium text-accent transition hover:bg-accent/15"
        >
          <span aria-hidden="true">✎</span>
          {t("Editar configuración")}
        </button>
        {data.status !== "running" && (
          <button
            type="button"
            onClick={() => void remove()}
            disabled={busy !== null}
            className="ml-auto rounded-full border border-line px-4 py-2 text-[12px] text-muted transition hover:border-down/40 hover:text-down disabled:opacity-40"
          >
            {t("Borrar")}
          </button>
        )}
      </div>

      <DeploymentTimingCard
        symbol={data.symbol}
        timeframe={data.timeframe}
        timeFilter={effectiveTimeFilter}
        status={data.status}
        editable={true}
        onConfigure={() => setSettingsOpen(true)}
      />

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-line/60 bg-surface-2/30 px-4 py-2.5 text-[11px] leading-relaxed text-muted">
        <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/60">
          {t("último ciclo")}
        </span>
        <span className="text-ink/80">
          {data.lastDecision || t("Sin datos todavía")}
        </span>
        {data.lastTickAt ? (
          <span className="ml-auto font-mono text-[9px] text-muted/60">
            {formatDateTime(new Date(data.lastTickAt))}
          </span>
        ) : null}
      </div>

      {(error || data.lastError) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-down/30 bg-down/5 px-4 py-3 text-[12px] leading-relaxed text-down">
          <span className="min-w-0 flex-1">{error || data.lastError}</span>
          {connectionError && (
            <button
              type="button"
              onClick={() => setMt5Help(true)}
              className="shrink-0 rounded-full border border-down/40 bg-surface px-3 py-1 text-[11px] text-down transition hover:bg-down/10"
            >
              {t("Cómo conectarlo")}
            </button>
          )}
        </div>
      )}

      {openOrders.length > 0 && (
        <section className="rounded-xl border border-line bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted">
              {t("Posiciones abiertas")}
              {data.mode === "dry" ? ` · ${t("Simulación")}` : ""}
            </h2>
            <span className="rounded-full border border-accent/30 bg-accent/[0.06] px-2.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-accent">
              {openOrders.length}/{data.maxOpenPositions}
            </span>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left font-mono text-[10px]">
              <thead className="border-b border-line/70 text-muted/70">
                <tr>
                  <th className="px-2 py-1.5 font-normal">{t("lado")}</th>
                  <th className="px-2 py-1.5 font-normal">{t("vol")}</th>
                  <th className="px-2 py-1.5 font-normal">{t("entrada")}</th>
                  <th className="px-2 py-1.5 font-normal">{t("stop")}</th>
                  <th className="px-2 py-1.5 font-normal">{t("objetivo")}</th>
                  <th className="px-2 py-1.5 font-normal">{t("abierta")}</th>
                </tr>
              </thead>
              <tbody>
                {openOrders.map((order) => (
                  <tr key={order.id} className="border-b border-line/40 last:border-b-0">
                    <td
                      className={`px-2 py-1.5 ${
                        order.side === "long" ? "text-up" : "text-down"
                      }`}
                    >
                      {order.side === "long" ? t("Largo") : t("Corto")}
                    </td>
                    <td className="px-2 py-1.5 text-ink/80">{order.volume}</td>
                    <td className="px-2 py-1.5 text-ink/80">{order.entryPrice}</td>
                    <td className="px-2 py-1.5 text-ink/80">{order.sl ?? "—"}</td>
                    <td className="px-2 py-1.5 text-ink/80">{order.tp ?? "—"}</td>
                    <td className="px-2 py-1.5 text-muted">
                      {formatDateTime(new Date(order.openedAt))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data.mode === "dry" ? (
            <p className="mt-2 text-[10px] leading-relaxed text-muted/70">
              {t(
                "Estas posiciones son simuladas dentro de Oryon; no son órdenes reales de MT5. Para operar en el bróker, usa un despliegue en cuenta demo.",
              )}
            </p>
          ) : null}
        </section>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
            {t("equity")}
          </p>
          <p className="mt-1.5 font-display text-[24px] leading-none text-ink">
            {money(data.equity)}
          </p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
            {t("balance")}
          </p>
          <p className="mt-1.5 font-display text-[24px] leading-none text-ink">
            {money(data.balance)}
          </p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
            {t("abierto")}
          </p>
          <p
            className={`mt-1.5 font-display text-[24px] leading-none ${
              (data.openPnl ?? 0) >= 0 ? "text-up" : "text-down"
            }`}
          >
            {money(data.openPnl)}
          </p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
            {t("cerrado")}
          </p>
          <p
            className={`mt-1.5 font-display text-[24px] leading-none ${
              data.closedPnl >= 0 ? "text-up" : "text-down"
            }`}
          >
            {money(data.closedPnl)}
          </p>
          <p className="mt-1 font-mono text-[9px] text-muted/70">
            {data.closedTrades}{" "}
            {data.closedTrades === 1 ? t("operación") : t("operaciones")}
          </p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted">
            {t("Acierto real")}
          </p>
          <p className="mt-1.5 font-display text-[24px] leading-none text-ink">
            {data.closedTrades > 0
              ? `${formatNumber((data.closedWins / data.closedTrades) * 100, 1)}%`
              : "—"}
          </p>
          <p className="mt-1 font-mono text-[9px] text-muted/70">
            {data.closedTrades > 0
              ? `${data.closedWins}/${data.closedTrades} ${t("cerradas")}`
              : t("sin operaciones cerradas")}
          </p>
        </div>
      </div>

      <div className="grid gap-4">
        <section className="rounded-xl border border-line bg-surface p-5">
          <h2 className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted">
            {t("equity reciente")}
          </h2>
          <div className="mt-3">
            <EquitySparkline snapshots={data.snapshots} />
          </div>
          <p className="mt-3 font-mono text-[9px] text-muted/70">
            {t("último ciclo")}{" "}
            {data.lastTickAt
              ? formatDateTime(new Date(data.lastTickAt))
              : t("todavía no ejecutado")}
          </p>
        </section>
      </div>

      <section className="rounded-xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted">
              {t("Rentabilidad histórica")}
            </p>
            <p className="mt-1 font-mono text-[10px] text-muted/70">
              {data.symbol} · {data.timeframe} ·{" "}
              {data.direction === "long"
                ? t("Compra")
                : data.direction === "short"
                  ? t("Venta")
                  : t("Automático")}
              {statsMeta
                ? ` · ${statsMeta.provider} · ${statsMeta.bars} ${t("velas")}`
                : ""}
              {statsMeta ? ` · ${formatDateTime(statsMeta.at)}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setStatsNonce((value) => value + 1)}
            disabled={statsLoading}
            className="rounded-full border border-accent/40 bg-accent/5 px-4 py-2 text-[11px] font-medium text-accent transition hover:bg-accent/10 disabled:opacity-40"
          >
            {statsLoading ? t("Calculando.") : t("Actualizar tabla")}
          </button>
        </div>

        {stats ? (
          <div className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line/70 sm:grid-cols-4">
            <Metric
              label={t("Retorno neto")}
              value={formatPct(stats.netProfitPct)}
              tone={stats.netProfitPct >= 0 ? "up" : "down"}
            />
            <Metric
              label={t("Drawdown máx.")}
              value={`${formatNumber(stats.maxDrawdownPct)}%`}
              tone="down"
            />
            <Metric
              label={t("Win rate")}
              value={`${formatNumber(stats.winRatePct, 1)}%`}
              hint={
                stats.totalTrades < 20
                  ? `${stats.wins}/${stats.totalTrades} · ${t("muestra pequeña")}`
                  : `${stats.wins}/${stats.totalTrades}`
              }
            />
            <Metric
              label={t("Profit factor")}
              value={
                stats.profitFactor === null
                  ? "—"
                  : formatNumber(stats.profitFactor)
              }
            />
            <Metric
              label={t("Sharpe")}
              value={
                stats.sharpe === null ? "—" : formatNumber(stats.sharpe)
              }
            />
            <Metric
              label={t("Expectativa")}
              value={formatPct(stats.expectancyPct)}
              tone={stats.expectancyPct >= 0 ? "up" : "down"}
            />
            <Metric
              label={t("Exposición")}
              value={`${formatNumber(stats.exposurePct, 1)}%`}
            />
            <Metric
              label={t("Costes")}
              value={formatNumber(stats.totalCosts)}
              hint={t("unidades")}
            />
            <Metric
              label={t("Buy & hold")}
              value={
                stats.benchmark ? formatPct(stats.benchmark.returnPct) : "—"
              }
              tone={
                stats.benchmark && stats.benchmark.returnPct >= 0
                  ? "up"
                  : "down"
              }
            />
            <Metric
              label={t("Diferencia")}
              value={
                stats.benchmark
                  ? formatPct(stats.netProfitPct - stats.benchmark.returnPct)
                  : "—"
              }
              tone={
                !stats.benchmark ||
                stats.netProfitPct - stats.benchmark.returnPct >= 0
                  ? "up"
                  : "down"
              }
            />
          </div>
        ) : (
          <p className="mt-3 text-[11px] text-muted/70">
            {statsError || t("Sin datos.")}
          </p>
        )}
        <p className="mt-2 text-[10px] leading-relaxed text-muted/70">
          {t(
            "Histórico sobre los últimos datos disponibles; no garantiza resultados futuros.",
          )}
        </p>
        {data.entryMode === "everyCandle" ? (
          <p className="mt-1 text-[10px] leading-relaxed text-accent/80">
            {t(
              "Modo «Cada vela» simulado con una posición a la vez, como una aproximación del despliegue.",
            )}
          </p>
        ) : null}
      </section>

      <section>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
            {t("órdenes")}
          </h2>
          <input
            value={orderQuery}
            onChange={(event) => setOrderQuery(event.target.value)}
            placeholder={t("Buscar orden…")}
            className="w-44 rounded-full border border-line bg-surface px-3 py-1 font-mono text-[10px] text-ink outline-none focus:border-accent/50"
          />
        </div>
        {data.orders.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-line px-4 py-6 text-[12px] text-muted/70">
            {t("Todavía no hay órdenes registradas.")}
          </p>
        ) : visibleOrders.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-line px-4 py-6 text-[12px] text-muted/70">
            {t("Ninguna orden coincide con la búsqueda.")}
          </p>
        ) : (
          <div className="mt-3 max-h-72 overflow-auto rounded-xl border border-line bg-surface">
            <table className="w-full min-w-[720px] text-left font-mono text-[10px]">
              <thead className="sticky top-0 z-10 border-b border-line/70 bg-surface text-muted/70">
                <tr>
                  <th className="px-3 py-2 font-normal">{t("fecha")}</th>
                  <th className="px-3 py-2 font-normal">{t("lado")}</th>
                  <th className="px-3 py-2 font-normal">{t("vol")}</th>
                  <th className="px-3 py-2 font-normal">{t("entrada")}</th>
                  <th className="px-3 py-2 font-normal">{t("salida")}</th>
                  <th className="px-3 py-2 font-normal">{t("pnl")}</th>
                  <th className="px-3 py-2 font-normal">{t("estado")}</th>
                  <th className="px-3 py-2 font-normal">{t("motivo")}</th>
                </tr>
              </thead>
              <tbody>
                {visibleOrders.map((order) => (
                  <tr key={order.id} className="border-b border-line/40 last:border-b-0">
                    <td className="whitespace-nowrap px-3 py-2 text-muted">
                      {formatDateTime(new Date(order.openedAt))}
                    </td>
                    <td
                      className={`px-3 py-2 ${
                        order.side === "long" ? "text-up" : "text-down"
                      }`}
                    >
                      {order.side === "long" ? "largo" : "corto"}
                    </td>
                    <td className="px-3 py-2 text-ink/80">{order.volume}</td>
                    <td className="px-3 py-2 text-ink/80">{order.entryPrice}</td>
                    <td className="px-3 py-2 text-ink/80">
                      {order.exitPrice ?? "—"}
                    </td>
                    <td
                      className={`px-3 py-2 ${
                        order.pnl === null
                          ? "text-muted"
                          : order.pnl >= 0
                            ? "text-up"
                            : "text-down"
                      }`}
                    >
                      {money(order.pnl)}
                    </td>
                    <td className="px-3 py-2 text-muted">
                      {order.status === "open" ? t("abierta") : t("cerrada")}
                    </td>
                    <td className="px-3 py-2 text-muted/80">{order.reason || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
            {t("registro")}
          </h2>
          <input
            value={eventQuery}
            onChange={(event) => setEventQuery(event.target.value)}
            placeholder={t("Buscar en el registro…")}
            className="w-48 rounded-full border border-line bg-surface px-3 py-1 font-mono text-[10px] text-ink outline-none focus:border-accent/50"
          />
        </div>
        {data.events.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-line px-4 py-6 text-[12px] text-muted/70">
            {t("Sin eventos todavía.")}
          </p>
        ) : visibleEvents.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-line px-4 py-6 text-[12px] text-muted/70">
            {t("Ningún evento coincide con la búsqueda.")}
          </p>
        ) : (
          <ol className="mt-3 flex max-h-72 flex-col divide-y divide-line/50 overflow-y-auto rounded-xl border border-line bg-surface">
            {visibleEvents.map((event) => (
              <li
                key={event.id}
                className="flex items-start gap-3 px-4 py-2.5 text-[11px]"
              >
                <span
                  className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                    event.level === "error"
                      ? "bg-down"
                      : event.level === "warn"
                        ? "bg-accent-2"
                        : event.level === "trade"
                          ? "bg-accent"
                          : "bg-muted/40"
                  }`}
                />
                <span className="flex-1 leading-relaxed text-ink/80">
                  {event.message}
                </span>
                <span className="shrink-0 font-mono text-[9px] text-muted/60">
                  {formatDateTime(new Date(event.createdAt))}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <p className="border-t border-line/60 pt-4 text-[10px] leading-relaxed text-muted/70">
        {t("Oryon evalúa la última vela cerrada y consulta el bróker cada 30 segundos. El modo simulación usa precios reales pero no envía órdenes.")}{" "}
        <Link
          href={`/strategies/${data.strategyId}`}
          className="text-accent hover:underline"
        >
          {t("Ver estrategia")}
        </Link>
        .
      </p>

      <Mt5HelpDialog
        open={mt5Help}
        onClose={() => setMt5Help(false)}
        onReady={handleMt5Ready}
      />

      {settingsOpen ? (
        <DeploymentSettingsDialog
          initial={{
            id: data.id,
            symbol: data.symbol,
            timeframe: data.timeframe,
            direction: data.direction,
            entryMode: data.entryMode,
            lossTimeStopBars: data.lossTimeStopBars,
            status: data.status,
            strategySymbol: definition?.symbol ?? data.symbol,
            description: data.description,
            definition,
            timeFilter: effectiveTimeFilter,
            maxOpenPositions: data.maxOpenPositions,
            closeAtR: data.closeAtR,
            stopLossX: data.stopLossX,
            riskPct: data.riskPct,
            sizingMode: data.sizingMode,
            fixedAmount: data.fixedAmount,
            fixedLots: data.fixedLots,
            maxDailyLossPct: data.maxDailyLossPct,
          }}
          onClose={() => setSettingsOpen(false)}
          onSaved={(deployment) => {
            if (deployment) setData(deployment as DeploymentView);
          }}
        />
      ) : null}
    </div>
  );
}

function Metric({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "up" | "down";
}) {
  const toneClass =
    tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-ink";
  return (
    <div className="bg-surface px-4 py-3">
      <p className="text-[9px] uppercase tracking-[0.14em] text-muted/80">
        {label}
      </p>
      <p className={`mt-1.5 font-mono text-[17px] leading-none ${toneClass}`}>
        {value}
      </p>
      {hint ? (
        <p className="mt-1 font-mono text-[9px] text-muted/60">{hint}</p>
      ) : null}
    </div>
  );
}
