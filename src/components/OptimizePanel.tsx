"use client";

import { useMemo, useState } from "react";
import {
  applyOptimization,
  MAX_OPTIMIZE_COMBINATIONS,
  MAX_OPTIMIZE_VALUES,
  objectiveLabel,
  OPTIMIZE_OBJECTIVES,
  type OptimizeCandidate,
  type OptimizeObjective,
} from "@/lib/backtest/optimize";
import type { BacktestMetrics } from "@/lib/backtest/types";
import {
  MAX_WF_OPT_FOLDS,
  MIN_WF_OPT_FOLDS,
  type WalkForwardOptimizeFold,
  type WalkForwardOptimizeResult,
} from "@/lib/backtest/walkforward-optimize";
import { formatNumber, formatPct } from "@/lib/format";
import type { Strategy } from "@/lib/strategy/schema";

interface OptimizePanelProps {
  strategy: Strategy;
  bars: number;
  dataSource: "real" | "synthetic";
  onApply: (strategy: Strategy) => void;
}

interface AxisConfig {
  key: string;
  label: string;
  detail: string;
  min: number;
  max: number;
  step: number;
  integer: boolean;
  defaultEnabled: boolean;
}

interface AxisRange {
  min: number;
  max: number;
  step: number;
}

interface OptimizeApiResponse {
  ok: true;
  objective: OptimizeObjective;
  combinations: number;
  discarded: number;
  results: OptimizeCandidate[];
  baseline: { metrics: BacktestMetrics; score: number };
  barsUsed: number;
  dataSource: "real" | "synthetic";
  provider: string;
  warnings: string[];
}

interface WalkForwardApiResponse extends WalkForwardOptimizeResult {
  ok: true;
  barsUsed: number;
  dataSource: "real" | "synthetic";
  provider: string;
  symbol: string;
  timeframe: string;
  warnings: string[];
}

const FOLD_OPTIONS = Array.from(
  { length: MAX_WF_OPT_FOLDS - MIN_WF_OPT_FOLDS + 1 },
  (_, index) => MIN_WF_OPT_FOLDS + index,
);

const DEFAULT_OPEN = false;

function riskStep(value: number): number {
  if (value >= 2) return 0.5;
  if (value >= 1) return 0.25;
  return 0.1;
}

function buildAxes(strategy: Strategy): AxisConfig[] {
  const axes: AxisConfig[] = strategy.indicators.map((indicator) => {
    const step = Math.max(1, Math.round(indicator.period * 0.2));

    return {
      key: `indicator:${indicator.id}`,
      label: `${indicator.kind.toUpperCase()} ${indicator.period}`,
      detail: indicator.id,
      min: Math.max(1, indicator.period - 2 * step),
      max: Math.min(500, indicator.period + 2 * step),
      step,
      integer: true,
      defaultEnabled: true,
    };
  });

  const { stopLossPct, takeProfitPct, maxBarsInTrade } = strategy.risk;
  const riskEnabled = strategy.indicators.length === 0;

  if (stopLossPct !== null) {
    const step = riskStep(stopLossPct);
    axes.push({
      key: "stopLossPct",
      label: "Stop loss",
      detail: "% del precio",
      min: Math.max(0, stopLossPct - 2 * step),
      max: Math.min(100, stopLossPct + 2 * step),
      step,
      integer: false,
      defaultEnabled: riskEnabled,
    });
  }

  if (takeProfitPct !== null) {
    const step = riskStep(takeProfitPct);
    axes.push({
      key: "takeProfitPct",
      label: "Take profit",
      detail: "% del precio",
      min: Math.max(0, takeProfitPct - 2 * step),
      max: Math.min(100, takeProfitPct + 2 * step),
      step,
      integer: false,
      defaultEnabled: riskEnabled,
    });
  }

  if (maxBarsInTrade !== null) {
    const step = Math.max(1, Math.round(maxBarsInTrade / 3));
    axes.push({
      key: "maxBarsInTrade",
      label: "Velas máximas",
      detail: "cierre por tiempo",
      min: Math.max(1, maxBarsInTrade - 2 * step),
      max: maxBarsInTrade + 2 * step,
      step,
      integer: true,
      defaultEnabled: riskEnabled,
    });
  }

  return axes;
}

function expandValues(range: AxisRange, integer: boolean): number[] {
  if (
    !Number.isFinite(range.min) ||
    !Number.isFinite(range.max) ||
    !Number.isFinite(range.step) ||
    range.step <= 0 ||
    range.min > range.max
  ) {
    return [];
  }

  const values: number[] = [];

  for (let index = 0; index < 60; index += 1) {
    const raw = range.min + index * range.step;
    if (raw > range.max + 1e-9) break;
    values.push(integer ? Math.round(raw) : Number(raw.toFixed(6)));
  }

  return [...new Set(values)];
}

function paramLabel(key: string, value: number, axes: AxisConfig[]): string {
  if (key.startsWith("indicator:")) {
    const axis = axes.find((item) => item.key === key);
    const kind = axis?.label.split(" ")[0] ?? "IND";
    return `${kind} ${value}`;
  }

  if (key === "stopLossPct") return `SL ${value}%`;
  if (key === "takeProfitPct") return `TP ${value}%`;
  if (key === "maxBarsInTrade") return `${value} velas`;
  return `${key} ${value}`;
}

export function OptimizePanel({
  strategy,
  bars,
  dataSource,
  onApply,
}: OptimizePanelProps) {
  const axes = useMemo(() => buildAxes(strategy), [strategy]);
  const signature = useMemo(
    () => JSON.stringify({ strategy, bars, dataSource }),
    [strategy, bars, dataSource],
  );

  const [open, setOpen] = useState(DEFAULT_OPEN);
  const [enabled, setEnabled] = useState<Record<string, boolean>>({});
  const [ranges, setRanges] = useState<Record<string, AxisRange>>({});
  const [objective, setObjective] = useState<OptimizeObjective>("balanced");
  const [folds, setFolds] = useState(3);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issues, setIssues] = useState<string[]>([]);
  const [response, setResponse] = useState<OptimizeApiResponse | null>(null);
  const [ranSignature, setRanSignature] = useState<string | null>(null);
  const [appliedKey, setAppliedKey] = useState<string | null>(null);

  const [wfLoading, setWfLoading] = useState(false);
  const [wfError, setWfError] = useState<string | null>(null);
  const [wfIssues, setWfIssues] = useState<string[]>([]);
  const [wfResponse, setWfResponse] =
    useState<WalkForwardApiResponse | null>(null);
  const [wfSignature, setWfSignature] = useState<string | null>(null);

  const rows = axes.map((axis) => {
    const range = ranges[axis.key] ?? {
      min: axis.min,
      max: axis.max,
      step: axis.step,
    };
    const isEnabled = enabled[axis.key] ?? axis.defaultEnabled;

    return {
      axis,
      range,
      enabled: isEnabled,
      values: expandValues(range, axis.integer),
    };
  });

  const activeRows = rows.filter((row) => row.enabled);
  const invalidRows = activeRows.filter(
    (row) =>
      row.values.length < 2 || row.values.length > MAX_OPTIMIZE_VALUES,
  );
  const combinations = activeRows.reduce(
    (total, row) => total * Math.max(row.values.length, 1),
    1,
  );
  const tooMany = combinations > MAX_OPTIMIZE_COMBINATIONS;
  const canRun =
    !loading &&
    activeRows.length > 0 &&
    invalidRows.length === 0 &&
    !tooMany;
  const canRunWalkForward = canRun && !wfLoading;

  const toggle = (key: string, value: boolean) => {
    setEnabled((current) => ({ ...current, [key]: value }));
  };

  const updateRange = (
    key: string,
    patch: Partial<AxisRange>,
    fallback: AxisRange,
  ) => {
    setRanges((current) => ({
      ...current,
      [key]: { ...(current[key] ?? fallback), ...patch },
    }));
  };

  const run = async () => {
    if (!canRun) return;

    setLoading(true);
    setError(null);
    setIssues([]);
    setAppliedKey(null);

    try {
      const payloadAxes = activeRows.map((row) => ({
        key: row.axis.key,
        values: row.values,
      }));

      const request = await fetch("/api/optimize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          strategy,
          bars,
          dataSource,
          objective,
          axes: payloadAxes,
        }),
      });

      const data = await request.json();

      if (!request.ok || !data.ok) {
        setError(data.error ?? "No se pudo optimizar la estrategia.");
        setIssues(Array.isArray(data.issues) ? data.issues : []);
        setResponse(null);
        return;
      }

      setResponse(data as OptimizeApiResponse);
      setRanSignature(signature);
    } catch {
      setError("Fallo de red al optimizar la estrategia.");
      setResponse(null);
    } finally {
      setLoading(false);
    }
  };

  const runWalkForward = async () => {
    if (!canRunWalkForward) return;

    setWfLoading(true);
    setWfError(null);
    setWfIssues([]);
    setAppliedKey(null);

    try {
      const payloadAxes = activeRows.map((row) => ({
        key: row.axis.key,
        values: row.values,
      }));

      const request = await fetch("/api/optimize/walkforward", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          strategy,
          bars,
          dataSource,
          objective,
          folds,
          axes: payloadAxes,
        }),
      });

      const data = await request.json();

      if (!request.ok || !data.ok) {
        setWfError(data.error ?? "No se pudo validar walk-forward.");
        setWfIssues(Array.isArray(data.issues) ? data.issues : []);
        setWfResponse(null);
        return;
      }

      setWfResponse(data as WalkForwardApiResponse);
      setWfSignature(signature);
    } catch {
      setWfError("Fallo de red al validar walk-forward.");
      setWfResponse(null);
    } finally {
      setWfLoading(false);
    }
  };

  const apply = (candidate: OptimizeCandidate) => {
    const key = JSON.stringify(candidate.params);
    onApply(applyOptimization(strategy, candidate.params));
    setAppliedKey(key);
  };

  const stale = response !== null && ranSignature !== signature;
  const wfStale = wfResponse !== null && wfSignature !== signature;

  return (
    <section className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line/70 px-5 py-3.5">
        <div>
          <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            Optimización de parámetros
          </h3>
          <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-muted">
            Prueba combinaciones de periodos y riesgo sobre la muestra actual.
            El ranking es in-sample: usa «Validar walk-forward» para comprobar
            si el ganador se mantiene fuera de los datos donde se eligió.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen((current) => !current)}
          className="rounded-full border border-line bg-surface px-4 py-1.5 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
        >
          {open ? "Cerrar" : "Abrir"}
        </button>
      </header>

      {open ? (
        <div className="p-5">
          {axes.length === 0 ? (
            <p className="text-[12px] leading-relaxed text-muted">
              Añade un indicador o define stop, objetivo o velas máximas para
              tener algo que optimizar.
            </p>
          ) : (
            <>
              <div className="grid gap-2.5">
                {rows.map(({ axis, range, enabled: isEnabled, values }) => {
                  const invalid =
                    isEnabled &&
                    (values.length < 2 ||
                      values.length > MAX_OPTIMIZE_VALUES);

                  return (
                    <div
                      key={axis.key}
                      className={`rounded-lg border px-3 py-2.5 transition ${
                        isEnabled
                          ? "border-line bg-surface-2/40"
                          : "border-line/60 bg-surface"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="flex items-center gap-2.5 text-[12px] text-ink">
                          <input
                            type="checkbox"
                            checked={isEnabled}
                            onChange={(event) =>
                              toggle(axis.key, event.target.checked)
                            }
                            className="h-3.5 w-3.5 accent-accent"
                          />
                          <span className="font-medium">{axis.label}</span>
                          <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted/70">
                            {axis.detail}
                          </span>
                        </label>
                        <span
                          className={`font-mono text-[10px] ${
                            invalid ? "text-down" : "text-muted/70"
                          }`}
                        >
                          {isEnabled
                            ? `${values.length} valores`
                            : "sin usar"}
                        </span>
                      </div>

                      {isEnabled ? (
                        <div className="mt-2.5 grid grid-cols-3 gap-2">
                          <AxisInput
                            label="Desde"
                            value={range.min}
                            step={range.step}
                            onChange={(value) =>
                              updateRange(axis.key, { min: value }, range)
                            }
                          />
                          <AxisInput
                            label="Hasta"
                            value={range.max}
                            step={range.step}
                            onChange={(value) =>
                              updateRange(axis.key, { max: value }, range)
                            }
                          />
                          <AxisInput
                            label="Paso"
                            value={range.step}
                            step={range.step}
                            onChange={(value) =>
                              updateRange(axis.key, { step: value }, range)
                            }
                          />
                        </div>
                      ) : null}

                      {invalid ? (
                        <p className="mt-2 text-[10.5px] leading-relaxed text-down">
                          El rango debe generar entre 2 y{" "}
                          {MAX_OPTIMIZE_VALUES} valores distintos.
                        </p>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 flex flex-wrap items-end gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted/70">
                    Objetivo
                  </span>
                  <select
                    value={objective}
                    onChange={(event) =>
                      setObjective(event.target.value as OptimizeObjective)
                    }
                    className="field min-w-[11rem]"
                  >
                    {OPTIMIZE_OBJECTIVES.map((option) => (
                      <option key={option} value={option}>
                        {objectiveLabel(option)}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="pb-1 font-mono text-[10.5px] text-muted">
                  {activeRows.length === 0
                    ? "Selecciona un parámetro"
                    : `${combinations.toLocaleString("es-ES")} combinaciones`}
                  {tooMany ? (
                    <span className="text-down">
                      {" "}
                      · máximo {MAX_OPTIMIZE_COMBINATIONS}
                    </span>
                  ) : null}
                </div>

                <label className="ml-auto flex flex-col gap-1">
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted/70">
                    Tramos
                  </span>
                  <select
                    value={folds}
                    onChange={(event) => setFolds(Number(event.target.value))}
                    className="field min-w-[5.5rem]"
                  >
                    {FOLD_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex flex-wrap gap-2 pb-0.5">
                  <button
                    type="button"
                    onClick={runWalkForward}
                    disabled={!canRunWalkForward}
                    className="rounded-full border border-line bg-surface px-4 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {wfLoading ? "Validando…" : "Validar walk-forward"}
                  </button>
                  <button
                    type="button"
                    onClick={run}
                    disabled={!canRun}
                    className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {loading ? "Optimizando…" : "Ejecutar optimización"}
                  </button>
                </div>
              </div>
            </>
          )}

          {error ? (
            <div className="mt-4 rounded-lg border border-down/30 bg-down/[0.05] px-4 py-3 text-[12px] text-down">
              <p>{error}</p>
              {issues.length > 0 ? (
                <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[11px]">
                  {issues.map((issue) => (
                    <li key={issue}>{issue}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          {response ? (
            <OptimizeResults
              response={response}
              axes={axes}
              stale={stale}
              appliedKey={appliedKey}
              onApply={apply}
            />
          ) : null}

          {wfError ? (
            <div className="mt-4 rounded-lg border border-down/30 bg-down/[0.05] px-4 py-3 text-[12px] text-down">
              <p>{wfError}</p>
              {wfIssues.length > 0 ? (
                <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[11px]">
                  {wfIssues.map((issue) => (
                    <li key={issue}>{issue}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          {wfResponse ? (
            <WalkForwardResults
              response={wfResponse}
              axes={axes}
              stale={wfStale}
            />
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function AxisInput({
  label,
  value,
  step,
  onChange,
}: {
  label: string;
  value: number;
  step: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted/60">
        {label}
      </span>
      <input
        type="number"
        value={value}
        step={step}
        onChange={(event) => {
          const next = Number(event.target.value);
          onChange(Number.isFinite(next) ? next : 0);
        }}
        className="field px-2 py-1.5 font-mono text-[11px]"
      />
    </label>
  );
}

function OptimizeResults({
  response,
  axes,
  stale,
  appliedKey,
  onApply,
}: {
  response: OptimizeApiResponse;
  axes: AxisConfig[];
  stale: boolean;
  appliedKey: string | null;
  onApply: (candidate: OptimizeCandidate) => void;
}) {
  const baseline = response.baseline.metrics;

  return (
    <div className="mt-5 border-t border-line/70 pt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
          {response.combinations.toLocaleString("es-ES")} combinaciones ·{" "}
          {response.discarded.toLocaleString("es-ES")} sin operaciones ·{" "}
          {objectiveLabel(response.objective)}
        </p>
        <p className="font-mono text-[10px] text-muted/60">
          {response.barsUsed.toLocaleString("es-ES")} velas ·{" "}
          {response.dataSource === "real"
            ? response.provider
            : "sintéticos"}
        </p>
      </div>

      {stale ? (
        <p className="mt-2 rounded-lg border border-accent-2/30 bg-accent-2/[0.05] px-3 py-2 text-[10.5px] leading-relaxed text-accent-2">
          La estrategia o la muestra han cambiado desde esta optimización.
          Vuelve a ejecutarla para que el ranking corresponda a lo que hay en el
          editor.
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 rounded-lg border border-line/70 bg-surface-2/50 px-3 py-2 font-mono text-[10.5px] text-muted">
        <span className="uppercase tracking-[0.12em] text-muted/60">actual</span>
        <span>
          retorno{" "}
          <span className={baseline.netProfitPct >= 0 ? "text-up" : "text-down"}>
            {formatPct(baseline.netProfitPct)}
          </span>
        </span>
        <span>
          dd <span className="text-ink/80">{formatNumber(baseline.maxDrawdownPct)}%</span>
        </span>
        <span>
          pf{" "}
          <span className="text-ink/80">
            {baseline.profitFactor === null
              ? "—"
              : formatNumber(baseline.profitFactor)}
          </span>
        </span>
        <span>
          ops <span className="text-ink/80">{baseline.totalTrades}</span>
        </span>
      </div>

      {response.results.length === 0 ? (
        <p className="mt-3 text-[12px] leading-relaxed text-muted">
          Ninguna combinación generó operaciones en esta muestra. Prueba otros
          rangos o revisa las condiciones de entrada.
        </p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-[12px]">
            <thead className="bg-surface-2 text-muted">
              <tr>
                <th className="px-3 py-2 font-normal">#</th>
                <th className="px-3 py-2 font-normal">Parámetros</th>
                <th className="px-3 py-2 text-right font-normal">Retorno</th>
                <th className="px-3 py-2 text-right font-normal">DD</th>
                <th className="px-3 py-2 text-right font-normal">PF</th>
                <th className="px-3 py-2 text-right font-normal">Ops</th>
                <th className="px-3 py-2 text-right font-normal" />
              </tr>
            </thead>
            <tbody className="font-mono">
              {response.results.map((candidate, index) => {
                const key = JSON.stringify(candidate.params);
                const applied = appliedKey === key;

                return (
                  <tr
                    key={key}
                    className={`border-t border-line/60 ${
                      index === 0 ? "bg-accent/[0.04]" : ""
                    }`}
                  >
                    <td className="px-3 py-2 text-muted/70">
                      {index + 1}
                      {index === 0 ? (
                        <span className="ml-1.5 font-mono text-[8.5px] uppercase tracking-[0.1em] text-accent">
                          mejor
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap gap-1.5">
                        {Object.entries(candidate.params).map(
                          ([paramKey, value]) => (
                            <span
                              key={paramKey}
                              title={paramKey}
                              className="rounded border border-line bg-surface px-1.5 py-0.5 text-[10px] text-ink/80"
                            >
                              {paramLabel(paramKey, value, axes)}
                            </span>
                          ),
                        )}
                      </div>
                    </td>
                    <td
                      className={`px-3 py-2 text-right ${
                        candidate.metrics.netProfitPct >= 0
                          ? "text-up"
                          : "text-down"
                      }`}
                    >
                      {formatPct(candidate.metrics.netProfitPct)}
                    </td>
                    <td className="px-3 py-2 text-right text-ink/80">
                      {formatNumber(candidate.metrics.maxDrawdownPct)}%
                    </td>
                    <td className="px-3 py-2 text-right text-ink/80">
                      {candidate.metrics.profitFactor === null
                        ? "—"
                        : formatNumber(candidate.metrics.profitFactor)}
                    </td>
                    <td className="px-3 py-2 text-right text-muted">
                      {candidate.metrics.totalTrades}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => onApply(candidate)}
                        className={`rounded-full border px-3 py-1 text-[10px] transition ${
                          applied
                            ? "border-up/40 bg-up/10 text-up"
                            : "border-line bg-surface text-muted hover:border-accent/40 hover:text-accent"
                        }`}
                      >
                        {applied ? "aplicado" : "Aplicar"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className="mt-3 text-[10px] leading-relaxed text-muted/60">
        Se descartan las combinaciones sin operaciones. Aplicar cambia solo el
        editor: no guarda ni ejecuta nada.
      </p>
    </div>
  );
}

const FOLD_DATE = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "short",
  year: "2-digit",
});

function tone(value: number): string {
  if (value > 0) return "text-up";
  if (value < 0) return "text-down";
  return "text-ink/80";
}

function formatDelta(value: number): string {
  if (Math.abs(value) < 0.005) return "0,00 pp";
  return `${value > 0 ? "+" : ""}${formatNumber(value)} pp`;
}

function WalkForwardResults({
  response,
  axes,
  stale,
}: {
  response: WalkForwardApiResponse;
  axes: AxisConfig[];
  stale: boolean;
}) {
  const beatBaseline =
    response.compoundedTestPct > response.compoundedBaselinePct;
  const improved = beatBaseline && response.profitableFolds > 0;

  return (
    <div className="mt-5 border-t border-line/70 pt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
          Walk-forward · {response.usedFolds} de {response.requestedFolds}{" "}
          tramos · {objectiveLabel(response.objective)}
        </p>
        <p className="font-mono text-[10px] text-muted/60">
          {response.combinationsPerFold.toLocaleString("es-ES")} combinaciones
          por tramo · {response.barsUsed.toLocaleString("es-ES")} velas ·{" "}
          {response.dataSource === "real" ? response.provider : "sintéticos"}
        </p>
      </div>

      {stale ? (
        <p className="mt-2 rounded-lg border border-accent-2/30 bg-accent-2/[0.05] px-3 py-2 text-[10.5px] leading-relaxed text-accent-2">
          La estrategia o la muestra han cambiado desde esta validación. Vuelve
          a ejecutarla para que los tramos correspondan al editor actual.
        </p>
      ) : null}

      <div className="mt-3 grid gap-px overflow-hidden rounded-lg border border-line bg-line/70 sm:grid-cols-2 lg:grid-cols-4">
        <WalkForwardMetric
          label="OOS encadenado"
          value={formatPct(response.compoundedTestPct)}
          detail="reoptimizando en cada tramo"
          toneClass={tone(response.compoundedTestPct)}
        />
        <WalkForwardMetric
          label="Base encadenada"
          value={formatPct(response.compoundedBaselinePct)}
          detail="sin cambiar parámetros"
          toneClass={tone(response.compoundedBaselinePct)}
        />
        <WalkForwardMetric
          label="Tramos en positivo"
          value={`${response.profitableFolds}/${response.usedFolds}`}
          detail={`mediana ${formatPct(response.medianTestPct)}`}
          toneClass={
            response.profitableFolds * 2 >= response.usedFolds
              ? "text-up"
              : "text-down"
          }
        />
        <WalkForwardMetric
          label="Supera a la base"
          value={`${response.beatsBaselineFolds}/${response.usedFolds}`}
          detail={`peor ${formatPct(response.worstTestPct)} · mejor ${formatPct(
            response.bestTestPct,
          )}`}
          toneClass={beatBaseline ? "text-up" : "text-down"}
        />
      </div>

      <p
        className={`mt-3 rounded-lg border px-3 py-2 text-[11px] leading-relaxed ${
          improved
            ? "border-up/30 bg-up/[0.05] text-up"
            : "border-accent-2/30 bg-accent-2/[0.05] text-accent-2"
        }`}
      >
        {improved
          ? "La reoptimización supera a mantener los parámetros actuales en los tramos no vistos. Aun así, es una muestra: no garantiza el futuro."
          : "La reoptimización no mejora a mantener los parámetros actuales fuera de la muestra. Señal de sobreajuste o de que el mercado cambió: revisa las condiciones antes de confiar en el ranking."}
      </p>

      {response.usedFolds < response.requestedFolds ? (
        <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
          Se pidieron {response.requestedFolds} tramos y solo{" "}
          {response.usedFolds} pudieron evaluarse con operaciones. La muestra
          puede ser demasiado corta para el número de tramos.
        </p>
      ) : null}

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-[12px]">
          <thead className="bg-surface-2 text-muted">
            <tr>
              <th className="px-3 py-2 font-normal">Tramo</th>
              <th className="px-3 py-2 font-normal">Entrenamiento</th>
              <th className="px-3 py-2 text-right font-normal">Test</th>
              <th className="px-3 py-2 text-right font-normal">DD</th>
              <th className="px-3 py-2 text-right font-normal">Ops</th>
              <th className="px-3 py-2 text-right font-normal">Base</th>
              <th className="px-3 py-2 text-right font-normal">Δ</th>
            </tr>
          </thead>
          <tbody className="font-mono">
            {response.folds.map((fold) => (
              <WalkForwardRow
                key={fold.index}
                fold={fold}
                axes={axes}
              />
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-3 text-[10px] leading-relaxed text-muted/60">
        Cada tramo entrena con todo lo anterior (ventana anclada) y se prueba en
        el siguiente, sin solaparse. Los indicadores se recalculan en cada
        tramo, así que el primero pierde el calentamiento previo. Δ compara el
        test reoptimizado con la estrategia actual en ese mismo tramo.
      </p>
    </div>
  );
}

function WalkForwardMetric({
  label,
  value,
  detail,
  toneClass,
}: {
  label: string;
  value: string;
  detail: string;
  toneClass: string;
}) {
  return (
    <div className="bg-surface px-3 py-2.5">
      <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted/60">
        {label}
      </p>
      <p className={`mt-1 font-mono text-[15px] ${toneClass}`}>{value}</p>
      <p className="mt-0.5 text-[10px] text-muted/70">{detail}</p>
    </div>
  );
}

function WalkForwardRow({
  fold,
  axes,
}: {
  fold: WalkForwardOptimizeFold;
  axes: AxisConfig[];
}) {
  const delta =
    fold.test === null
      ? null
      : fold.test.metrics.netProfitPct -
        fold.baselineTest.metrics.netProfitPct;

  return (
    <tr className="border-t border-line/60 align-top">
      <td className="px-3 py-2">
        <span className="text-ink/80">#{fold.index}</span>
        <p className="mt-0.5 text-[9.5px] leading-snug text-muted/60">
          {FOLD_DATE.format(fold.trainFrom)} → {FOLD_DATE.format(fold.testTo)}
          <br />
          {fold.trainBars} + {fold.testBars} velas
        </p>
      </td>
      <td className="px-3 py-2">
        {fold.params ? (
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(fold.params).map(([key, value]) => (
              <span
                key={key}
                title={key}
                className="rounded border border-line bg-surface px-1.5 py-0.5 text-[10px] text-ink/80"
              >
                {paramLabel(key, value, axes)}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-[10.5px] leading-relaxed text-muted/70">
            {fold.skippedReason ?? "Sin combinaciones válidas."}
          </span>
        )}
      </td>
      <td
        className={`px-3 py-2 text-right ${
          fold.test ? tone(fold.test.metrics.netProfitPct) : "text-muted/60"
        }`}
      >
        {fold.test ? formatPct(fold.test.metrics.netProfitPct) : "—"}
      </td>
      <td className="px-3 py-2 text-right text-ink/80">
        {fold.test ? `${formatNumber(fold.test.metrics.maxDrawdownPct)}%` : "—"}
      </td>
      <td className="px-3 py-2 text-right text-muted">
        {fold.test ? fold.test.metrics.totalTrades : "—"}
      </td>
      <td className="px-3 py-2 text-right text-muted">
        {formatPct(fold.baselineTest.metrics.netProfitPct)}
      </td>
      <td className={`px-3 py-2 text-right ${delta === null ? "" : tone(delta)}`}>
        {delta === null ? "—" : formatDelta(delta)}
      </td>
    </tr>
  );
}
