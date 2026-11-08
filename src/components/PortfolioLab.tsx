"use client";

import { useState } from "react";
import { EquityChart } from "@/components/EquityChart";
import { useT } from "@/components/I18nProvider";
import type {
  PortfolioCorrelation,
  PortfolioLegResult,
  PortfolioResult,
} from "@/lib/backtest/portfolio";
import { formatDateTime, formatNumber, formatPct } from "@/lib/format";
import type { PortfolioStrategyOption } from "@/lib/persistence/queries";

interface PortfolioResponse extends PortfolioResult {
  dataSources: Array<{
    versionId: string;
    symbol: string;
    source: string;
    provider: string;
    datasetId: string | null;
    bars: number;
  }>;
  missingLegs: Array<{ versionId: string; symbol: string; error: string }>;
}

interface Feedback {
  kind: "ok" | "error";
  text: string;
  details?: string[];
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
  return (
    <div className="rounded-xl border border-line bg-surface px-4 py-3.5">
      <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted/60">
        {label}
      </p>
      <p
        className={`mt-1 font-mono text-[18px] ${
          tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-ink"
        }`}
      >
        {value}
      </p>
      {hint && <p className="mt-0.5 text-[10px] text-muted/70">{hint}</p>}
    </div>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
        {label}
      </span>
      {children}
      {hint && <span className="text-[10px] leading-relaxed text-muted/70">{hint}</span>}
    </label>
  );
}

function inputClass(): string {
  return "w-full rounded-lg border border-line bg-paper px-3 py-2 font-mono text-[12px] text-ink outline-none focus:border-accent/50";
}

function correlationClass(value: number | null): string {
  if (value === null) return "text-muted/40";
  if (value >= 0.8) return "bg-down/20 text-down";
  if (value >= 0.5) return "bg-accent-2/20 text-accent-2";
  if (value <= -0.5) return "bg-up/20 text-up";
  return "text-ink/70";
}

function exitReasonLabel(reason: string, t: (key: string) => string): string {
  if (reason === "signal") return t("señal");
  if (reason === "stop") return t("stop");
  if (reason === "target") return t("objetivo");
  if (reason === "time") return t("tiempo");
  if (reason === "limit") return t("límite diario");
  if (reason === "end") return t("fin de muestra");
  return reason;
}

export function PortfolioLab({
  strategies,
}: {
  strategies: PortfolioStrategyOption[];
}) {
  const t = useT();
  const [selected, setSelected] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const strategy of strategies.slice(0, 2)) {
      const latest = strategy.versions[0];
      if (latest) initial[strategy.id] = latest.id;
    }
    return initial;
  });

  const [initialEquity, setInitialEquity] = useState("10000");
  const [bars, setBars] = useState("1500");
  const [dataSource, setDataSource] = useState<"real" | "synthetic">("real");
  const [maxConcurrent, setMaxConcurrent] = useState("6");
  const [maxGross, setMaxGross] = useState("100");
  const [maxDailyLoss, setMaxDailyLoss] = useState("5");
  const [maxRisk, setMaxRisk] = useState("10");
  const [corrThreshold, setCorrThreshold] = useState("0.7");
  const [corrPenalty, setCorrPenalty] = useState("0.5");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [result, setResult] = useState<PortfolioResponse | null>(null);

  const selectedIds = Object.values(selected);

  function toggleStrategy(strategy: PortfolioStrategyOption) {
    setSelected((current) => {
      const next = { ...current };
      if (next[strategy.id]) {
        delete next[strategy.id];
      } else {
        const latest = strategy.versions[0];
        if (latest) next[strategy.id] = latest.id;
      }
      return next;
    });
  }

  function selectVersion(strategyId: string, versionId: string) {
    setSelected((current) => ({ ...current, [strategyId]: versionId }));
  }

  async function run() {
    if (busy) return;
    if (selectedIds.length < 2) {
      setFeedback({
        kind: "error",
        text: t("Elige al menos dos estrategias para construir la cartera."),
      });
      return;
    }

    setBusy(true);
    setFeedback(null);
    setResult(null);

    try {
      const response = await fetch("/api/portfolio/backtest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          versionIds: selectedIds,
          initialEquity: Number(initialEquity),
          bars: Number(bars),
          dataSource,
          maxConcurrentPositions: Number(maxConcurrent),
          maxGrossExposurePct: Number(maxGross),
          maxDailyLossPct: Number(maxDailyLoss),
          maxPortfolioRiskPct: Number(maxRisk),
          correlationThreshold: Number(corrThreshold),
          correlationPenalty: Number(corrPenalty),
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | (PortfolioResponse & { ok?: boolean; error?: string; issues?: string[] })
        | null;

      if (!response.ok || !payload?.ok) {
        setFeedback({
          kind: "error",
          text: payload?.error ?? t("No se pudo ejecutar la cartera."),
          details: payload?.issues,
        });
        return;
      }

      setResult(payload);
    } catch {
      setFeedback({
        kind: "error",
        text: t("Fallo de red al llamar al motor de cartera."),
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6 flex flex-col gap-5">
      <section className="card-shadow-sm rounded-xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
              {t("estrategias de la cartera")}
            </h2>
            <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
              {t(
                "Cada estrategia aporta una versión concreta. El capital se reparte entre las seleccionadas.",
              )}
            </p>
          </div>
          <span className="font-mono text-[10px] text-muted/60">
            {selectedIds.length} {t("seleccionadas")}
          </span>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {strategies.map((strategy) => {
            const selectedVersionId = selected[strategy.id];
            const selectedVersion =
              strategy.versions.find((version) => version.id === selectedVersionId) ??
              strategy.versions[0];

            return (
              <div
                key={strategy.id}
                className={`rounded-xl border p-4 transition ${
                  selectedVersionId
                    ? "border-accent/40 bg-accent/[0.03]"
                    : "border-line/70 bg-paper/40"
                }`}
              >
                <label className="flex cursor-pointer items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={Boolean(selectedVersionId)}
                    onChange={() => toggleStrategy(strategy)}
                    className="mt-1"
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-medium text-ink">
                      {t(strategy.name)}
                    </span>
                    <span className="mt-0.5 block font-mono text-[9.5px] uppercase tracking-[0.1em] text-muted/70">
                      {selectedVersion
                        ? `${selectedVersion.symbol} · ${selectedVersion.timeframe} · v${selectedVersion.version}`
                        : `${strategy.versions.length} ${t("versiones")}`}
                    </span>
                  </span>
                </label>

                {selectedVersionId && (
                  <select
                    value={selectedVersionId}
                    onChange={(event) =>
                      selectVersion(strategy.id, event.target.value)
                    }
                    className="mt-3 w-full rounded-lg border border-line bg-paper px-3 py-2 font-mono text-[11px] text-ink outline-none focus:border-accent/50"
                  >
                    {strategy.versions.map((version) => (
                      <option key={version.id} value={version.id}>
                        v{version.version} · {version.symbol} · {version.timeframe}
                      </option>
                    ))}
                  </select>
                )}

                <p className="mt-2 line-clamp-2 text-[10.5px] leading-relaxed text-muted/70">
                  {t(strategy.description) || t("Sin descripción.")}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="card-shadow-sm rounded-xl border border-line bg-surface p-5">
        <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
          {t("capital y límites compartidos")}
        </h2>
        <p className="mt-1 max-w-2xl text-[11.5px] leading-relaxed text-muted">
          {t(
            "Estos límites se aplican a la cartera entera. Si se alcanza la pérdida diaria, se cierran las posiciones y se bloquean entradas hasta el día siguiente.",
          )}
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field label={t("capital inicial")}>
            <input
              type="number"
              min={1000}
              step={1000}
              value={initialEquity}
              onChange={(event) => setInitialEquity(event.target.value)}
              className={inputClass()}
            />
          </Field>
          <Field label={t("velas por símbolo")} hint={t("100 – 20.000")}>
            <input
              type="number"
              min={100}
              max={20000}
              step={100}
              value={bars}
              onChange={(event) => setBars(event.target.value)}
              className={inputClass()}
            />
          </Field>
          <Field label={t("datos")}>
            <select
              value={dataSource}
              onChange={(event) =>
                setDataSource(event.target.value === "synthetic" ? "synthetic" : "real")
              }
              className={inputClass()}
            >
              <option value="real">{t("reales")}</option>
              <option value="synthetic">{t("sintéticos")}</option>
            </select>
          </Field>
          <Field label={t("máx. posiciones simultáneas")}>
            <input
              type="number"
              min={1}
              max={20}
              value={maxConcurrent}
              onChange={(event) => setMaxConcurrent(event.target.value)}
              className={inputClass()}
            />
          </Field>
          <Field
            label={t("exposición bruta máx.")}
            hint={t("% del equity; 100 = sin apalancamiento")}
          >
            <input
              type="number"
              min={10}
              max={500}
              step={10}
              value={maxGross}
              onChange={(event) => setMaxGross(event.target.value)}
              className={inputClass()}
            />
          </Field>
          <Field
            label={t("pérdida diaria máx.")}
            hint={t("% del equity de inicio del día")}
          >
            <input
              type="number"
              min={0}
              max={50}
              step={0.5}
              value={maxDailyLoss}
              onChange={(event) => setMaxDailyLoss(event.target.value)}
              className={inputClass()}
            />
          </Field>
          <Field
            label={t("riesgo agregado máx.")}
            hint={t("% del equity en stops abiertos")}
          >
            <input
              type="number"
              min={0.1}
              max={50}
              step={0.5}
              value={maxRisk}
              onChange={(event) => setMaxRisk(event.target.value)}
              className={inputClass()}
            />
          </Field>
          <Field
            label={t("umbral de correlación")}
            hint={t("a partir de aquí se reduce el tamaño")}
          >
            <input
              type="number"
              min={0}
              max={0.99}
              step={0.05}
              value={corrThreshold}
              onChange={(event) => setCorrThreshold(event.target.value)}
              className={inputClass()}
            />
          </Field>
          <Field
            label={t("penalización por correlación")}
            hint={t("0 = ignorar; 1 = recorte máximo")}
          >
            <input
              type="number"
              min={0}
              max={1}
              step={0.05}
              value={corrPenalty}
              onChange={(event) => setCorrPenalty(event.target.value)}
              className={inputClass()}
            />
          </Field>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void run()}
            disabled={busy || selectedIds.length < 2}
            className="rounded-full bg-accent px-5 py-2.5 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? t("Ejecutando cartera…") : t("Ejecutar cartera")}
          </button>
          <span className="font-mono text-[10px] text-muted/70">
            {selectedIds.length < 2
              ? t("Selecciona al menos dos estrategias.")
              : t("El cálculo puede tardar unos segundos.")}
          </span>
        </div>

        {feedback && (
          <div
            className={`mt-4 rounded-lg border px-4 py-3 text-[12px] leading-relaxed ${
              feedback.kind === "ok"
                ? "border-up/30 bg-up/[0.05] text-up"
                : "border-down/30 bg-down/[0.05] text-down"
            }`}
          >
            <p>{feedback.text}</p>
            {feedback.details && feedback.details.length > 0 && (
              <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px]">
                {feedback.details.map((detail) => (
                  <li key={detail}>{detail}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {result && <PortfolioResults result={result} />}
    </div>
  );
}

function downloadResult(result: PortfolioResponse) {
  const blob = new Blob([JSON.stringify(result, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `oryon-cartera-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

function PortfolioResults({ result }: { result: PortfolioResponse }) {
  const t = useT();
  const metrics = result.metrics;
  const correlation = result.correlation;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => downloadResult(result)}
          className="rounded-full border border-line bg-surface px-4 py-1.5 text-[11px] text-muted transition hover:border-accent/40 hover:text-accent"
        >
          {t("Descargar JSON")}
        </button>
      </div>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric
          label={t("Retorno neto")}
          value={formatPct(metrics.netProfitPct)}
          hint={`${formatNumber(result.finalEquity, 0)} ${t("equity final")}`}
          tone={metrics.netProfitPct >= 0 ? "up" : "down"}
        />
        <Metric
          label={t("Drawdown máx.")}
          value={`${formatNumber(metrics.maxDrawdownPct)}%`}
          hint={t("curva de cartera")}
          tone="down"
        />
        <Metric
          label={t("Sharpe")}
          value={metrics.sharpe === null ? "—" : formatNumber(metrics.sharpe)}
          hint={t("retornos diarios")}
        />
        <Metric
          label={t("Profit factor")}
          value={
            metrics.profitFactor === null
              ? "—"
              : formatNumber(metrics.profitFactor)
          }
          hint={`${metrics.wins}/${metrics.totalTrades} ${t("ganadoras")}`}
        />
        <Metric
          label={t("Win rate")}
          value={`${formatNumber(metrics.winRatePct, 1)}%`}
          hint={`${metrics.totalTrades} ${t("operaciones")}`}
        />
        <Metric
          label={t("Exposición media")}
          value={`${formatNumber(result.limits.averageGrossExposurePct, 1)}%`}
          hint={`${t("pico")} ${formatNumber(result.limits.peakGrossExposurePct, 1)}%`}
        />
        <Metric
          label={t("Correlación media")}
          value={
            correlation?.average === null || !correlation
              ? "—"
              : formatNumber(correlation.average, 2)
          }
          hint={
            correlation?.max === null || !correlation
              ? t("sin muestra suficiente")
              : `${t("máx.")} ${formatNumber(correlation.max, 2)}`
          }
        />
        <Metric
          label={t("Límite diario")}
          value={`${result.limits.dailyLossHits}`}
          hint={t("veces activado")}
          tone={result.limits.dailyLossHits > 0 ? "down" : undefined}
        />
      </section>

      <EquityChart
        points={result.equityCurve}
        initialEquity={result.initialEquity}
        benchmark={result.benchmarkEquityCurve}
        seriesLabel="cartera"
      />

      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <LimitSummary result={result} />
        <CorrelationCard correlation={correlation} />
      </div>

      <section className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface">
        <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/70 px-5 py-3.5">
          <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            {t("Contribución por estrategia")}
          </h2>
          <span className="font-mono text-[10px] text-muted/60">
            {result.legs.length} {t("estrategias")}
          </span>
        </header>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-[11px]">
            <thead className="bg-surface-2/60 font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
              <tr>
                <th className="px-4 py-2.5 font-normal">{t("Estrategia")}</th>
                <th className="px-4 py-2.5 font-normal">{t("Símbolo")}</th>
                <th className="px-4 py-2.5 text-right font-normal">{t("Peso")}</th>
                <th className="px-4 py-2.5 text-right font-normal">{t("Ops")}</th>
                <th className="px-4 py-2.5 text-right font-normal">{t("Acierto")}</th>
                <th className="px-4 py-2.5 text-right font-normal">{t("P&L")}</th>
                <th className="px-4 py-2.5 text-right font-normal">{t("Contrib.")}</th>
                <th className="px-4 py-2.5 text-right font-normal">{t("Bloqueos")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60 font-mono">
              {result.legs.map((leg) => (
                <LegRow key={leg.versionId} leg={leg} />
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface">
        <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/70 px-5 py-3.5">
          <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            {t("Últimas operaciones de la cartera")}
          </h2>
          <span className="font-mono text-[10px] text-muted/60">
            {result.trades.length} {t("mostradas")}
          </span>
        </header>
        {result.trades.length === 0 ? (
          <p className="px-5 py-6 text-[12px] text-muted">
            {t("La cartera no ha abierto ninguna operación en esta muestra.")}
          </p>
        ) : (
          <div className="max-h-[420px] overflow-auto">
            <table className="w-full min-w-[860px] text-left text-[11px]">
              <thead className="sticky top-0 bg-surface-2 font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
                <tr>
                  <th className="px-4 py-2.5 font-normal">{t("Símbolo")}</th>
                  <th className="px-4 py-2.5 font-normal">{t("Estrategia")}</th>
                  <th className="px-4 py-2.5 font-normal">{t("Lado")}</th>
                  <th className="px-4 py-2.5 font-normal">{t("Entrada")}</th>
                  <th className="px-4 py-2.5 font-normal">{t("Salida")}</th>
                  <th className="px-4 py-2.5 text-right font-normal">{t("P&L")}</th>
                  <th className="px-4 py-2.5 font-normal">{t("Motivo")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60 font-mono">
                {[...result.trades].reverse().slice(0, 80).map((trade, index) => (
                  <tr key={`${trade.versionId}-${trade.entryTime}-${index}`}>
                    <td className="px-4 py-2 text-ink/85">{trade.symbol}</td>
                    <td className="max-w-[180px] truncate px-4 py-2 text-muted">
                      {t(trade.strategyName)}
                    </td>
                    <td
                      className={`px-4 py-2 ${
                        trade.side === "long" ? "text-up" : "text-down"
                      }`}
                    >
                      {trade.side === "long" ? t("largo") : t("corto")}
                    </td>
                    <td className="px-4 py-2 text-muted/80">
                      {formatDateTime(new Date(trade.entryTime))}
                    </td>
                    <td className="px-4 py-2 text-muted/80">
                      {formatDateTime(new Date(trade.exitTime))}
                    </td>
                    <td
                      className={`px-4 py-2 text-right ${
                        trade.pnl >= 0 ? "text-up" : "text-down"
                      }`}
                    >
                      {formatNumber(trade.pnl)}
                    </td>
                    <td className="px-4 py-2 text-muted">
                      {exitReasonLabel(trade.exitReason, t)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {result.warnings.length > 0 && (
        <section className="rounded-xl border border-accent-2/30 bg-accent-2/[0.05] px-4 py-3 text-[11.5px] leading-relaxed text-accent-2">
          <p className="font-medium">{t("Avisos de la cartera")}</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {result.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </section>
      )}

      {result.missingLegs.length > 0 && (
        <section className="rounded-xl border border-down/30 bg-down/[0.05] px-4 py-3 text-[11.5px] leading-relaxed text-down">
          <p className="font-medium">
            {t("Estrategias que no se pudieron incluir")}
          </p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {result.missingLegs.map((leg) => (
              <li key={leg.versionId}>
                {leg.symbol}: {leg.error}
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted/60">
        {result.dataSources
          .map(
            (source) =>
              `${source.symbol}: ${source.source === "real" ? source.provider : t("sintéticos")} · ${source.bars} ${t("velas")}`,
          )
          .join("  ·  ")}
      </p>
    </div>
  );
}

function LegRow({ leg }: { leg: PortfolioLegResult }) {
  const t = useT();
  return (
    <tr>
      <td className="max-w-[220px] truncate px-4 py-2.5 text-ink/85">
        {t(leg.strategyName)} <span className="text-muted/60">v{leg.version}</span>
      </td>
      <td className="px-4 py-2.5 text-ink/80">
        {leg.symbol} <span className="text-muted/60">{leg.timeframe}</span>
      </td>
      <td className="px-4 py-2.5 text-right text-muted">
        {formatNumber(leg.allocationPct, 1)}%
      </td>
      <td className="px-4 py-2.5 text-right text-ink/80">{leg.trades}</td>
      <td className="px-4 py-2.5 text-right text-muted">
        {formatNumber(leg.winRatePct, 1)}%
      </td>
      <td
        className={`px-4 py-2.5 text-right ${
          leg.netProfit >= 0 ? "text-up" : "text-down"
        }`}
      >
        {formatNumber(leg.netProfit)}
      </td>
      <td
        className={`px-4 py-2.5 text-right ${
          leg.netProfitPct >= 0 ? "text-up" : "text-down"
        }`}
      >
        {formatPct(leg.netProfitPct)}
      </td>
      <td className="px-4 py-2.5 text-right text-muted">{leg.blocked}</td>
    </tr>
  );
}

function LimitSummary({ result }: { result: PortfolioResponse }) {
  const t = useT();
  const limits = result.limits;
  const items = [
    {
      label: t("Posiciones pico"),
      value: `${limits.peakConcurrent} / ${limits.maxConcurrentPositions}`,
    },
    {
      label: t("Exposición bruta pico"),
      value: `${formatNumber(limits.peakGrossExposurePct, 1)}%`,
    },
    {
      label: t("Bloqueos por concurrencia"),
      value: `${limits.blockedByConcurrency}`,
    },
    {
      label: t("Bloqueos por exposición"),
      value: `${limits.blockedByExposure}`,
    },
    {
      label: t("Bloqueos por riesgo"),
      value: `${limits.blockedByRisk}`,
    },
    {
      label: t("Bloqueos por límite diario"),
      value: `${limits.blockedByDailyLoss}`,
    },
    {
      label: t("Ajustes por correlación"),
      value: `${limits.scaledByCorrelation}`,
    },
    {
      label: t("Ajustes por exposición/riesgo"),
      value: `${limits.scaledByExposure + limits.scaledByRisk}`,
    },
  ];

  return (
    <section className="card-shadow-sm rounded-xl border border-line bg-surface p-5">
      <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
        {t("Lo que hicieron los límites")}
      </h2>
      <p className="mt-1 text-[11px] leading-relaxed text-muted">
        {t(
          "No basta con ver el retorno: aquí se ve cuántas entradas se bloquearon o se redujeron para respetar el capital compartido.",
        )}
      </p>
      <dl className="mt-4 grid grid-cols-2 gap-x-5 gap-y-2.5 font-mono text-[10.5px]">
        {items.map((item) => (
          <div key={item.label} className="flex items-baseline justify-between gap-2">
            <dt className="text-muted/70">{item.label}</dt>
            <dd className="text-ink/85">{item.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function CorrelationCard({
  correlation,
}: {
  correlation: PortfolioCorrelation | null;
}) {
  const t = useT();

  return (
    <section className="card-shadow-sm rounded-xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
          {t("Correlación")}
        </h2>
        <span className="font-mono text-[10px] text-muted/60">
          {correlation
            ? `${correlation.symbols.length} ${t("símbolos")}`
            : t("sin datos")}
        </span>
      </div>

      {!correlation ? (
        <p className="mt-3 text-[11.5px] leading-relaxed text-muted">
          {t(
            "Hacen falta al menos dos símbolos con retornos comunes para calcular la matriz.",
          )}
        </p>
      ) : (
        <>
          <div className="mt-3 overflow-x-auto">
            <table className="text-[10px]">
              <thead>
                <tr>
                  <th className="px-2 py-1.5" />
                  {correlation.symbols.map((symbol) => (
                    <th
                      key={symbol}
                      className="px-2 py-1.5 font-mono text-[9px] text-muted"
                    >
                      {symbol}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {correlation.symbols.map((symbol, row) => (
                  <tr key={symbol}>
                    <th className="whitespace-nowrap px-2 py-1.5 text-left font-mono text-[9px] text-muted">
                      {symbol}
                    </th>
                    {correlation.matrix[row].map((value, column) => (
                      <td
                        key={`${symbol}-${correlation.symbols[column]}`}
                        className={`px-2 py-1.5 text-center font-mono text-[9px] ${correlationClass(
                          value,
                        )}`}
                      >
                        {value === null ? "—" : value.toFixed(2)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="mt-3 space-y-1 text-[10.5px] text-muted">
            {correlation.highPairs.map((pair) => (
              <li key={`${pair.a}-${pair.b}`}>
                <span className="font-mono text-ink/80">
                  {pair.a} / {pair.b}
                </span>{" "}
                {pair.value.toFixed(2)}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
