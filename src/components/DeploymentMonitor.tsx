"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatDateTime, formatNumber } from "@/lib/format";
import { useT } from "@/components/I18nProvider";

export interface DeploymentView {
  id: string;
  status: "stopped" | "running" | "error";
  mode: "dry" | "live";
  symbol: string;
  timeframe: string;
  magic: number;
  riskPct: number;
  maxDailyLossPct: number;
  allowReal: boolean;
  strategyId: string;
  strategyName: string;
  versionId: string;
  version: number;
  lastTickAt: string | null;
  lastError: string;
  startedAt: string | null;
  stoppedAt: string | null;
  createdAt: string;
  equity: number | null;
  balance: number | null;
  openPnl: number | null;
  openOrders: number;
  closedPnl: number;
  closedTrades: number;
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
const CLOUD_TICK_MS = 30_000;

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
  const inFlight = useRef(false);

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

  /**
   * Simulación en la nube: mientras la página está abierta se evalúa la última
   * vela cada ciclo, sin depender del puente de MetaTrader. En modo real el
   * ciclo lo ejecuta el PC con la app abierta.
   */
  useEffect(() => {
    if (!auto || data.mode !== "dry" || data.status !== "running") return;

    const run = async () => {
      try {
        await fetch(`/api/live/deployments/${data.id}/tick`, {
          method: "POST",
        });
      } catch {
        // El refresco siguiente mostrará el último error del despliegue.
      }
      await refresh();
    };

    void run();
    const timer = setInterval(() => void run(), CLOUD_TICK_MS);
    return () => clearInterval(timer);
  }, [auto, data.mode, data.status, data.id, refresh]);

  const act = async (action: string, body: Record<string, unknown>) => {
    setBusy(action);
    setError("");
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
        setError(payload.error ?? "La acción no se pudo completar.");
        return;
      }
      if (payload.deployment) setData(payload.deployment as DeploymentView);
    } catch {
      setError(t("La acción no se pudo completar."));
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

  const open = data.orders.find((order) => order.status === "open") ?? null;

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
              ? "border-down/40 bg-down/10 text-down"
              : "border-line bg-surface-2 text-muted"
          }`}
        >
          {data.mode === "live" ? t("órdenes reales") : t("simulación")}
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

      {data.mode === "dry" ? (
        <p className="text-[11px] leading-relaxed text-muted">
          {t(
            "Simulación en la nube: Oryon evalúa las velas cada 30 s sin necesidad de la app.",
          )}
        </p>
      ) : null}

      {(error || data.lastError) && (
        <div className="rounded-lg border border-down/30 bg-down/5 px-4 py-3 text-[12px] leading-relaxed text-down">
          {error || data.lastError}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-line bg-surface p-5">
          <h2 className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted">
            {t("posición abierta")}
          </h2>
          {open ? (
            <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 font-mono text-[11px]">
              <div>
                <dt className="text-muted/60">{t("lado")}</dt>
                <dd className={open.side === "long" ? "text-up" : "text-down"}>
                  {open.side === "long" ? "largo" : "corto"}
                </dd>
              </div>
              <div>
                <dt className="text-muted/60">{t("volumen")}</dt>
                <dd className="text-ink">{open.volume}</dd>
              </div>
              <div>
                <dt className="text-muted/60">{t("entrada")}</dt>
                <dd className="text-ink">{open.entryPrice}</dd>
              </div>
              <div>
                <dt className="text-muted/60">{t("ticket")}</dt>
                <dd className="truncate text-ink/80">{open.ticket}</dd>
              </div>
              <div>
                <dt className="text-muted/60">{t("stop")}</dt>
                <dd className="text-ink/80">{open.sl ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-muted/60">{t("objetivo")}</dt>
                <dd className="text-ink/80">{open.tp ?? "—"}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-muted/60">{t("abierta")}</dt>
                <dd className="text-ink/80">
                  {formatDateTime(new Date(open.openedAt))}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="mt-3 text-[12px] text-muted/70">
              {t("Sin posición abierta.")}
            </p>
          )}
        </section>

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

      <section>
        <h2 className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
          {t("órdenes")}
        </h2>
        {data.orders.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-line px-4 py-6 text-[12px] text-muted/70">
            {t("Todavía no hay órdenes registradas.")}
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto rounded-xl border border-line bg-surface">
            <table className="w-full min-w-[720px] text-left font-mono text-[10px]">
              <thead className="border-b border-line/70 text-muted/70">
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
                {data.orders.map((order) => (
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
        <h2 className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
          {t("registro")}
        </h2>
        {data.events.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-line px-4 py-6 text-[12px] text-muted/70">
            {t("Sin eventos todavía.")}
          </p>
        ) : (
          <ol className="mt-3 flex flex-col divide-y divide-line/50 rounded-xl border border-line bg-surface">
            {data.events.map((event) => (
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
    </div>
  );
}
