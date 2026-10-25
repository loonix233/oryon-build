"use client";

import { useMemo, useState } from "react";
import { EquityChart } from "@/components/EquityChart";
import type { BacktestResult } from "@/lib/backtest/types";
import type {
  Comparator,
  ConditionNode,
  Operand,
  Strategy,
} from "@/lib/strategy/schema";
import { cloneStrategy, strategyPresets } from "@/lib/strategy/presets";

const COMPARATOR_LABEL: Record<Comparator, string> = {
  gt: "es mayor que",
  gte: "es mayor o igual que",
  lt: "es menor que",
  lte: "es menor o igual que",
  crossAbove: "cruza por encima de",
  crossBelow: "cruza por debajo de",
};

const MARKETS = [
  { value: "crypto", label: "Cripto" },
  { value: "forex", label: "Forex" },
] as const;

const TIMEFRAMES = ["1m", "5m", "15m", "1h", "4h", "1d"] as const;

const DIRECTIONS = [
  { value: "both", label: "Largo y corto" },
  { value: "long", label: "Solo largo" },
  { value: "short", label: "Solo corto" },
] as const;

const BAR_OPTIONS = [500, 1_500, 5_000];

export function StrategyLab() {
  const [strategy, setStrategy] = useState<Strategy>(() =>
    cloneStrategy(strategyPresets[0]),
  );
  const [bars, setBars] = useState(1_500);
  const [result, setResult] = useState<BacktestResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [issues, setIssues] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const update = <K extends keyof Strategy>(
    key: K,
    value: Strategy[K],
  ): void => {
    setStrategy((current) => ({ ...current, [key]: value }));
  };

  const updateRisk = (key: keyof Strategy["risk"], value: number | null) => {
    setStrategy((current) => ({
      ...current,
      risk: { ...current.risk, [key]: value },
    }));
  };

  const updateCost = (key: keyof Strategy["costs"], value: number) => {
    setStrategy((current) => ({
      ...current,
      costs: { ...current.costs, [key]: value },
    }));
  };

  const updateIndicatorPeriod = (id: string, period: number) => {
    setStrategy((current) => ({
      ...current,
      indicators: current.indicators.map((indicator) =>
        indicator.id === id ? { ...indicator, period } : indicator,
      ),
    }));
  };

  const loadPreset = (name: string) => {
    const preset = strategyPresets.find((item) => item.name === name);
    if (preset) {
      setStrategy(cloneStrategy(preset));
      setResult(null);
      setError(null);
      setIssues([]);
    }
  };

  const run = async () => {
    setLoading(true);
    setError(null);
    setIssues([]);

    try {
      const response = await fetch("/api/backtest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ strategy, bars }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error ?? "No se pudo ejecutar el backtest.");
        setIssues(Array.isArray(data.issues) ? data.issues : []);
        setResult(null);
        return;
      }

      setResult(data as BacktestResult);
    } catch {
      setError("Fallo de red al llamar al motor de backtesting.");
    } finally {
      setLoading(false);
    }
  };

  const rules = useMemo(
    () => [
      {
        title: "Entrada en largo",
        group: strategy.entry.long,
      },
      {
        title: "Entrada en corto",
        group: strategy.entry.short,
      },
      {
        title: "Salida en largo",
        group: strategy.exit.long,
      },
      {
        title: "Salida en corto",
        group: strategy.exit.short,
      },
    ],
    [strategy],
  );

  const metrics = result?.metrics;

  return (
    <div className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
      {/* Panel de configuración */}
      <aside className="flex flex-col gap-4">
        <section className="rounded-xl border border-line bg-panel p-4">
          <label className="mb-2 block font-mono text-[11px] uppercase tracking-widest text-muted">
            Estrategia base
          </label>
          <select
            value={strategy.name}
            onChange={(event) => loadPreset(event.target.value)}
            className="w-full rounded-md border border-line bg-panel-2 px-3 py-2 text-sm text-white outline-none focus:border-accent/60"
          >
            {strategyPresets.map((preset) => (
              <option key={preset.name} value={preset.name}>
                {preset.name}
              </option>
            ))}
          </select>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            {strategy.description}
          </p>
        </section>

        <section className="rounded-xl border border-line bg-panel p-4">
          <h3 className="mb-3 font-mono text-[11px] uppercase tracking-widest text-muted">
            Mercado
          </h3>

          <div className="grid grid-cols-2 gap-2">
            <Field label="Mercado">
              <select
                value={strategy.market}
                onChange={(event) =>
                  update("market", event.target.value as Strategy["market"])
                }
                className="w-full rounded-md border border-line bg-panel-2 px-2 py-1.5 text-sm"
              >
                {MARKETS.map((market) => (
                  <option key={market.value} value={market.value}>
                    {market.label}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Temporalidad">
              <select
                value={strategy.timeframe}
                onChange={(event) =>
                  update(
                    "timeframe",
                    event.target.value as Strategy["timeframe"],
                  )
                }
                className="w-full rounded-md border border-line bg-panel-2 px-2 py-1.5 text-sm"
              >
                {TIMEFRAMES.map((timeframe) => (
                  <option key={timeframe} value={timeframe}>
                    {timeframe}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="Símbolo" className="mt-2">
            <input
              value={strategy.symbol}
              onChange={(event) => update("symbol", event.target.value)}
              className="w-full rounded-md border border-line bg-panel-2 px-2 py-1.5 font-mono text-sm"
            />
          </Field>

          <Field label="Dirección" className="mt-2">
            <select
              value={strategy.direction}
              onChange={(event) =>
                update("direction", event.target.value as Strategy["direction"])
              }
              className="w-full rounded-md border border-line bg-panel-2 px-2 py-1.5 text-sm"
            >
              {DIRECTIONS.map((direction) => (
                <option key={direction.value} value={direction.value}>
                  {direction.label}
                </option>
              ))}
            </select>
          </Field>
        </section>

        <section className="rounded-xl border border-line bg-panel p-4">
          <h3 className="mb-3 font-mono text-[11px] uppercase tracking-widest text-muted">
            Indicadores
          </h3>

          {strategy.indicators.length === 0 ? (
            <p className="text-xs text-muted">Esta estrategia no usa indicadores.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {strategy.indicators.map((indicator) => (
                <div
                  key={indicator.id}
                  className="flex items-center justify-between gap-3"
                >
                  <span className="font-mono text-xs text-white/80">
                    {indicator.kind.toUpperCase()}
                    <span className="text-muted"> · {indicator.id}</span>
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={indicator.period}
                    onChange={(event) =>
                      updateIndicatorPeriod(
                        indicator.id,
                        Number(event.target.value),
                      )
                    }
                    className="w-20 rounded-md border border-line bg-panel-2 px-2 py-1 text-right font-mono text-sm"
                  />
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-line bg-panel p-4">
          <h3 className="mb-3 font-mono text-[11px] uppercase tracking-widest text-muted">
            Riesgo y costes
          </h3>

          <div className="grid grid-cols-2 gap-2">
            <Field label="Tamaño (%)">
              <NumberInput
                value={strategy.risk.positionSizePct}
                onChange={(value) => updateRisk("positionSizePct", value)}
              />
            </Field>
            <Field label="Stop loss (%)">
              <NumberInput
                value={strategy.risk.stopLossPct}
                onChange={(value) => updateRisk("stopLossPct", value)}
                nullable
              />
            </Field>
            <Field label="Take profit (%)">
              <NumberInput
                value={strategy.risk.takeProfitPct}
                onChange={(value) => updateRisk("takeProfitPct", value)}
                nullable
              />
            </Field>
            <Field label="Velas máx.">
              <NumberInput
                value={strategy.risk.maxBarsInTrade}
                onChange={(value) => updateRisk("maxBarsInTrade", value)}
                nullable
                integer
              />
            </Field>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            <Field label="Spread %">
              <NumberInput
                value={strategy.costs.spreadPct}
                onChange={(value) => updateCost("spreadPct", value ?? 0)}
                step={0.001}
              />
            </Field>
            <Field label="Comisión %">
              <NumberInput
                value={strategy.costs.commissionPct}
                onChange={(value) => updateCost("commissionPct", value ?? 0)}
                step={0.001}
              />
            </Field>
            <Field label="Slippage %">
              <NumberInput
                value={strategy.costs.slippagePct}
                onChange={(value) => updateCost("slippagePct", value ?? 0)}
                step={0.001}
              />
            </Field>
          </div>
        </section>

        <section className="rounded-xl border border-line bg-panel p-4">
          <Field label="Velas de la muestra">
            <select
              value={bars}
              onChange={(event) => setBars(Number(event.target.value))}
              className="w-full rounded-md border border-line bg-panel-2 px-2 py-1.5 text-sm"
            >
              {BAR_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option.toLocaleString("es-ES")} velas
                </option>
              ))}
            </select>
          </Field>

          <button
            type="button"
            onClick={run}
            disabled={loading}
            className="mt-3 w-full rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-ink transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Ejecutando…" : "Ejecutar backtest"}
          </button>

          <p className="mt-2 text-[11px] leading-relaxed text-muted">
            Datos sintéticos deterministas. El objetivo es validar el motor, no
            estimar rentabilidad futura.
          </p>
        </section>
      </aside>

      {/* Panel de resultados */}
      <div className="flex min-w-0 flex-col gap-4">
        {error && (
          <div className="rounded-xl border border-down/40 bg-down/5 p-4 text-sm text-down">
            <p className="font-medium">{error}</p>
            {issues.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-down/90">
                {issues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {metrics && result ? (
          <>
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Metric
                label="Retorno neto"
                value={formatPct(metrics.netProfitPct)}
                tone={metrics.netProfitPct >= 0 ? "up" : "down"}
              />
              <Metric
                label="Drawdown máx."
                value={`${metrics.maxDrawdownPct.toFixed(2)}%`}
                tone="down"
              />
              <Metric
                label="Win rate"
                value={`${metrics.winRatePct.toFixed(1)}%`}
                hint={`${metrics.wins}/${metrics.totalTrades}`}
              />
              <Metric
                label="Profit factor"
                value={
                  metrics.profitFactor === null
                    ? "—"
                    : metrics.profitFactor.toFixed(2)
                }
              />
              <Metric
                label="Sharpe"
                value={metrics.sharpe === null ? "—" : metrics.sharpe.toFixed(2)}
              />
              <Metric
                label="Expectativa"
                value={formatPct(metrics.expectancyPct)}
                tone={metrics.expectancyPct >= 0 ? "up" : "down"}
              />
              <Metric
                label="Exposición"
                value={`${metrics.exposurePct.toFixed(1)}%`}
              />
              <Metric
                label="Costes"
                value={`${metrics.totalCosts.toFixed(2)}`}
                hint="unidades"
              />
            </section>

            <EquityChart
              points={result.equityCurve}
              initialEquity={result.initialEquity}
            />

            <section className="rounded-xl border border-line bg-panel">
              <header className="flex items-center justify-between border-b border-line px-4 py-3">
                <h3 className="font-mono text-[11px] uppercase tracking-widest text-muted">
                  Operaciones recientes
                </h3>
                <span className="font-mono text-[11px] text-muted">
                  {metrics.totalTrades} en total
                </span>
              </header>

              <div className="max-h-72 overflow-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-panel-2 text-muted">
                    <tr>
                      <th className="px-4 py-2 font-normal">#</th>
                      <th className="px-4 py-2 font-normal">Lado</th>
                      <th className="px-4 py-2 font-normal">Entrada</th>
                      <th className="px-4 py-2 font-normal">Salida</th>
                      <th className="px-4 py-2 font-normal">Barras</th>
                      <th className="px-4 py-2 font-normal">Motivo</th>
                      <th className="px-4 py-2 text-right font-normal">PnL</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono">
                    {result.trades.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-6 text-center text-muted">
                          La estrategia no generó operaciones en esta muestra.
                        </td>
                      </tr>
                    ) : (
                      result.trades
                        .slice(-40)
                        .reverse()
                        .map((trade, index) => (
                          <tr
                            key={`${trade.entryIndex}-${trade.exitIndex}-${index}`}
                            className="border-t border-line-soft"
                          >
                            <td className="px-4 py-1.5 text-muted">
                              {result.trades.length - index}
                            </td>
                            <td
                              className={
                                trade.side === "long" ? "text-up" : "text-down"
                              }
                            >
                              {trade.side === "long" ? "largo" : "corto"}
                            </td>
                            <td className="px-4 py-1.5">
                              {trade.entryPrice.toFixed(4)}
                            </td>
                            <td className="px-4 py-1.5">
                              {trade.exitPrice.toFixed(4)}
                            </td>
                            <td className="px-4 py-1.5 text-muted">{trade.bars}</td>
                            <td className="px-4 py-1.5 text-muted">
                              {trade.exitReason}
                            </td>
                            <td
                              className={`px-4 py-1.5 text-right ${
                                trade.pnl >= 0 ? "text-up" : "text-down"
                              }`}
                            >
                              {trade.pnl >= 0 ? "+" : ""}
                              {trade.pnl.toFixed(2)}
                            </td>
                          </tr>
                        ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        ) : (
          <section className="flex min-h-[420px] flex-col items-center justify-center rounded-xl border border-dashed border-line bg-panel/40 p-10 text-center">
            <p className="font-mono text-[11px] uppercase tracking-widest text-accent/80">
              laboratorio
            </p>
            <h2 className="mt-3 text-xl font-medium text-white">
              Ajusta la estrategia y ejecuta
            </h2>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">
              El motor evaluará cada vela con las condiciones de la izquierda y
              devolverá métricas, curva de equity y operaciones.
            </p>
          </section>
        )}

        <section className="rounded-xl border border-line bg-panel p-4">
          <h3 className="mb-3 font-mono text-[11px] uppercase tracking-widest text-muted">
            Reglas de la estrategia
          </h3>

          <div className="grid gap-3 sm:grid-cols-2">
            {rules.map((rule) => (
              <div
                key={rule.title}
                className="rounded-lg border border-line-soft bg-panel-2 p-3"
              >
                <p className="mb-1.5 text-xs font-medium text-white/80">
                  {rule.title}
                </p>
                {rule.group ? (
                  <p className="font-mono text-[11px] leading-relaxed text-muted">
                    {describeGroup(rule.group, strategy)}
                  </p>
                ) : (
                  <p className="font-mono text-[11px] text-muted">
                    sin condición
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function describeGroup(
  group: NonNullable<Strategy["entry"]["long"]>,
  strategy: Strategy,
): string {
  const separator = group.mode === "all" ? " Y " : " O ";
  return group.conditions
    .map((node) => describeNode(node, strategy))
    .join(separator);
}

function describeNode(node: ConditionNode, strategy: Strategy): string {
  if ("mode" in node) {
    return `(${describeGroup(node, strategy)})`;
  }
  return `${describeOperand(node.left, strategy)} ${COMPARATOR_LABEL[node.op]} ${describeOperand(node.right, strategy)}`;
}

function describeOperand(operand: Operand, strategy: Strategy): string {
  switch (operand.type) {
    case "constant":
      return String(operand.value);
    case "price":
      return `precio ${operand.field}`;
    case "indicator": {
      const spec = strategy.indicators.find(
        (indicator) => indicator.id === operand.indicatorId,
      );
      return spec ? `${spec.kind.toUpperCase()}(${spec.period})` : operand.indicatorId;
    }
  }
}

function Field({
  label,
  children,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-[11px] text-muted">{label}</span>
      {children}
    </label>
  );
}

function NumberInput({
  value,
  onChange,
  nullable = false,
  integer = false,
  step = 0.1,
}: {
  value: number | null;
  onChange: (value: number | null) => void;
  nullable?: boolean;
  integer?: boolean;
  step?: number;
}) {
  return (
    <input
      type="number"
      step={integer ? 1 : step}
      value={value ?? ""}
      placeholder={nullable ? "—" : undefined}
      onChange={(event) => {
        const raw = event.target.value;
        if (raw === "") {
          onChange(nullable ? null : 0);
          return;
        }
        const parsed = Number(raw);
        if (!Number.isFinite(parsed)) return;
        onChange(integer ? Math.trunc(parsed) : parsed);
      }}
      className="w-full rounded-md border border-line bg-panel-2 px-2 py-1.5 font-mono text-sm"
    />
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
    tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-white";

  return (
    <div className="rounded-lg border border-line bg-panel px-4 py-3">
      <p className="text-[11px] text-muted">{label}</p>
      <p className={`mt-1 font-mono text-lg ${toneClass}`}>{value}</p>
      {hint && <p className="font-mono text-[10px] text-muted">{hint}</p>}
    </div>
  );
}

function formatPct(value: number): string {
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
}
