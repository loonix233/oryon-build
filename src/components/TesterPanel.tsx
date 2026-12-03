"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatDateTime, formatNumber, formatPct } from "@/lib/format";
import {
  TESTER_MODELS,
  TESTER_MODEL_LABEL,
  TESTER_TIMEFRAMES,
  type TesterModel,
} from "@/lib/strategy/tester";
import { useT } from "@/components/I18nProvider";

export interface TesterPanelJob {
  id: string;
  status: string;
  requestedAt: Date;
  startedAt: Date | null;
  finishedAt: Date | null;
  lastError: string;
  params: Record<string, unknown>;
  run: {
    symbol: string;
    timeframe: string;
    model: string;
    currency: string;
    netProfit: number;
    netProfitPct: number;
    maxDrawdownPct: number;
    totalTrades: number;
    winRatePct: number;
    profitFactor: number;
    sharpeRatio: number;
    expectedPayoff: number;
    recoveryFactor: number;
    historyQuality: number;
    bars: number;
    ticks: number;
    fromDate: Date | null;
    toDate: Date | null;
    createdAt: Date;
  } | null;
}

const STATUS: Record<string, { label: string; className: string }> = {
  queued: {
    label: "En cola",
    className: "border-accent-2/40 bg-accent-2/10 text-accent-2",
  },
  running: {
    label: "Ejecutando en el PC",
    className: "border-accent/40 bg-accent/10 text-accent",
  },
  done: {
    label: "Completada",
    className: "border-up/40 bg-up/10 text-up",
  },
  error: {
    label: "Error",
    className: "border-down/40 bg-down/10 text-down",
  },
};

function textParam(
  params: Record<string, unknown>,
  key: string,
  fallback: string,
): string {
  const value = params[key];
  return typeof value === "string" && value.length > 0 ? value : fallback;
}

function monthsAgo(months: number): string {
  const date = new Date();
  date.setUTCMonth(date.getUTCMonth() - months);
  return date.toISOString().slice(0, 10);
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Resultado real del Strategy Tester y botón para volver a probar.
 *
 * La prueba corre en el PC, no aquí: este panel solo encola y enseña lo que
 * devuelve MetaTrader 5. Por eso el estado «en cola» es normal si el PC está
 * apagado.
 */
export function TesterPanel({
  strategyId,
  versionId,
  defaultSymbol,
  defaultTimeframe,
  tester,
}: {
  strategyId: string;
  versionId: string;
  defaultSymbol: string;
  defaultTimeframe: string;
  tester: TesterPanelJob | null;
}) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);

  const params = tester?.params ?? {};
  const [symbol, setSymbol] = useState(
    textParam(params, "symbol", defaultSymbol).toUpperCase(),
  );
  const [fromDate, setFromDate] = useState(
    textParam(params, "fromDate", monthsAgo(6)),
  );
  const [toDate, setToDate] = useState(
    textParam(params, "toDate", today()),
  );
  const [timeframe, setTimeframe] = useState(
    TESTER_TIMEFRAMES.includes(defaultTimeframe as never)
      ? defaultTimeframe
      : "1h",
  );

  const changeTimeframe = (next: string) => {
    setTimeframe(next);
    if (next !== "1m" && next !== "5m") return;
    const from = new Date(`${fromDate}T00:00:00Z`).getTime();
    const to = new Date(`${toDate}T00:00:00Z`).getTime();
    const months = (to - from) / (30 * 24 * 60 * 60 * 1000);
    if (Number.isFinite(months) && months > 3) {
      setFromDate(monthsAgo(2));
    }
  };
  const [model, setModel] = useState<TesterModel>(
    Object.keys(TESTER_MODELS).includes(String(params.model))
      ? (params.model as TesterModel)
      : "ohlc1m",
  );

  const status = tester ? STATUS[tester.status] ?? STATUS.queued : null;
  const run = tester?.run ?? null;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setPending(true);
    setMessage("");
    setFailed(false);

    try {
      const response = await fetch(`/api/strategies/${strategyId}/tester`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          versionId,
          params: { symbol, fromDate, toDate, model, timeframe },
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;

      if (!response.ok || !payload?.ok) {
        setFailed(true);
        setMessage(payload?.error ?? "No se pudo encolar la prueba.");
        return;
      }

      setOpen(false);
      setMessage(
        t("Prueba encolada. El PC la ejecutará en cuanto el Strategy Tester esté libre."),
      );
      router.refresh();
    } catch {
      setFailed(true);
      setMessage(t("No se pudo contactar con el servidor."));
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="mt-4 rounded-lg border border-line/70 bg-surface-2/30 px-4 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted/70">
          {t("Strategy Tester · MT5")}
        </span>
        {status ? (
          <span
            className={`rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] ${status.className}`}
          >
            {t(status.label)}
          </span>
        ) : (
          <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted/60">
            {t("Sin prueba todavía")}
          </span>
        )}

        {tester && tester.status !== "done" && (
          <span className="font-mono text-[10px] text-muted/60">
            {formatDateTime(tester.requestedAt)}
          </span>
        )}

        <button
          type="button"
          onClick={() => {
            setOpen((current) => !current);
            setMessage("");
          }}
          className="ml-auto rounded-full border border-line bg-surface px-3 py-1 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
        >
          {open ? t("Cancelar") : t("Probar de nuevo")}
        </button>
      </div>

      {tester?.status === "error" && tester.lastError && (
        <p
          className="mt-2 line-clamp-3 text-[11px] leading-[1.6] text-down/90"
          title={tester.lastError}
        >
          {tester.lastError}
        </p>
      )}

      {tester?.status === "queued" && (
        <p className="mt-2 text-[11px] leading-[1.6] text-muted">
          {t("Esperando a que el PC recoja la prueba. Si el PC está apagado, seguirá aquí hasta que vuelva.")}
        </p>
      )}

      {tester?.status === "running" && (
        <p className="mt-2 text-[11px] leading-[1.6] text-muted">
          {t("MetaTrader 5 está ejecutando la prueba en el terminal portátil. Puede tardar varios minutos.")}
        </p>
      )}

      {run && (
        <div className="mt-3 flex flex-col gap-2">
          <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 font-mono text-[11px]">
            <span className={run.netProfitPct >= 0 ? "text-up" : "text-down"}>
              {formatPct(run.netProfitPct)}
            </span>
            <span className="text-muted">
              {formatNumber(run.netProfit, 2)} {run.currency}
            </span>
            <span className="text-muted">
              {t("dd")} {formatNumber(run.maxDrawdownPct)}%
            </span>
            <span className="text-muted">
              {run.totalTrades}{" "}
              {run.totalTrades === 1 ? t("operación") : t("operaciones")} ·{" "}
              {formatNumber(run.winRatePct, 0)}{t("% acierto")}
            </span>
            <span className="text-muted">
              {t("PF")} {formatNumber(run.profitFactor, 2)} {t("· Sharpe")}{" "}
              {formatNumber(run.sharpeRatio, 2)}
            </span>
            <span className="text-muted">
              {run.symbol} · {run.timeframe} {t("· calidad")}{" "}
              {formatNumber(run.historyQuality, 0)}%
            </span>
            <a
              href={`/api/strategies/${strategyId}/tester/${tester?.id}`}
              target="_blank"
              rel="noreferrer"
              className="text-accent transition hover:underline"
            >
              {t("informe completo →")}
            </a>
          </div>
          <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted/60">
            {run.fromDate ? run.fromDate.toISOString().slice(0, 10) : "—"} →{" "}
            {run.toDate ? run.toDate.toISOString().slice(0, 10) : "—"} ·{" "}
            {run.bars.toLocaleString("es-ES")} {t("barras ·")}{" "}
            {run.ticks.toLocaleString("es-ES")} {t("ticks ·")}{" "}
            {run.createdAt ? formatDateTime(run.createdAt) : ""}
          </p>
        </div>
      )}

      {open && (
        <form
          onSubmit={submit}
          className="mt-3 grid grid-cols-2 gap-2 border-t border-line/60 pt-3 sm:grid-cols-4"
        >
          <label className="block">
            <span className="mb-1 block font-mono text-[9px] uppercase tracking-[0.12em] text-muted/70">
              {t("Símbolo")}
            </span>
            <input
              className="field"
              value={symbol}
              onChange={(event) => setSymbol(event.target.value.toUpperCase())}
              placeholder={t("EURUSD")}
              required
            />
          </label>
          <label className="block">
            <span className="mb-1 block font-mono text-[9px] uppercase tracking-[0.12em] text-muted/70">
              {t("Desde")}
            </span>
            <input
              className="field"
              type="date"
              value={fromDate}
              onChange={(event) => setFromDate(event.target.value)}
              required
            />
          </label>
          <label className="block">
            <span className="mb-1 block font-mono text-[9px] uppercase tracking-[0.12em] text-muted/70">
              {t("Hasta")}
            </span>
            <input
              className="field"
              type="date"
              value={toDate}
              onChange={(event) => setToDate(event.target.value)}
              required
            />
          </label>
          <label className="block">
            <span className="mb-1 block font-mono text-[9px] uppercase tracking-[0.12em] text-muted/70">
              {t("Temporalidad")}
            </span>
            <select
              className="field"
              value={timeframe}
              onChange={(event) => changeTimeframe(event.target.value)}
            >
              {TESTER_TIMEFRAMES.map((item) => (
                <option key={item} value={item}>
                  {item.toUpperCase()}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block font-mono text-[9px] uppercase tracking-[0.12em] text-muted/70">
              {t("Modelo")}
            </span>
            <select
              className="field"
              value={model}
              onChange={(event) => setModel(event.target.value as TesterModel)}
            >
              {Object.entries(TESTER_MODEL_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <p className="col-span-2 text-[10px] leading-[1.5] text-muted/70 sm:col-span-3">
            {t("El EA se genera con esta temporalidad. Si el bróker no ofrece el símbolo, la prueba fallará y lo dirá aquí.")}
          </p>
          <p className="col-span-2 text-[10px] leading-[1.5] text-muted/70 sm:col-span-4">
            {t("MT5 puede mostrar «No responde» mientras ejecuta la prueba; es normal. No cierres el terminal hasta que termine.")}
          </p>
          <button
            type="submit"
            disabled={pending}
            className="rounded-full bg-accent px-4 py-1.5 text-[11px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-60"
          >
            {pending ? t("Encolando…") : t("Encolar prueba")}
          </button>
        </form>
      )}

      {message && (
        <p
          className={`mt-2 text-[11px] leading-[1.6] ${
            failed ? "text-down/90" : "text-muted"
          }`}
        >
          {message}
        </p>
      )}
    </div>
  );
}
