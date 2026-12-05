"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EquityChart } from "@/components/EquityChart";
import { ExplainResult } from "@/components/ExplainResult";
import { useT } from "@/components/I18nProvider";
import type { BacktestResult } from "@/lib/backtest/types";
import { formatNumber, formatPct } from "@/lib/format";
import { displaySymbol } from "@/lib/market/symbols";
import {
  breakoutStrategy,
  cloneStrategy,
  emaCrossStrategy,
  rsiMeanReversionStrategy,
} from "@/lib/strategy/presets";
import { saveLabDraft } from "@/lib/strategy/draft";
import { validateStrategy, type Strategy } from "@/lib/strategy/schema";

type TemplateId = "trend" | "reversion" | "breakout";
type Market = "crypto" | "forex";
type Timeframe = "15m" | "1h" | "4h" | "1d";
type RiskProfile = "conservative" | "balanced" | "aggressive";

type WizardResult = BacktestResult & {
  barsUsed: number;
  dataSource: "real" | "synthetic";
  provider: string;
  warnings: string[];
};

const TEMPLATES: Record<
  TemplateId,
  { strategy: Strategy; title: string; body: string; tag: string }
> = {
  trend: {
    strategy: emaCrossStrategy,
    title: "Seguir la tendencia",
    body: "Cruce de medias: entra cuando la rápida cruza la lenta y deja correr la tendencia con trailing.",
    tag: "Tendencia",
  },
  reversion: {
    strategy: rsiMeanReversionStrategy,
    title: "Volver a la media",
    body: "RSI en sobreventa/sobrecompra: busca que el precio vuelva a su zona neutra.",
    tag: "Reversión",
  },
  breakout: {
    strategy: breakoutStrategy,
    title: "Ruptura de rango",
    body: "Entra cuando el precio rompe el máximo/mínimo de las últimas 20 velas.",
    tag: "Ruptura",
  },
};

const SYMBOLS: Record<Market, readonly string[]> = {
  crypto: [
    "BTCUSDT",
    "ETHUSDT",
    "SOLUSDT",
    "BNBUSDT",
    "XRPUSDT",
    "ADAUSDT",
    "DOGEUSDT",
    "LINKUSDT",
    "AVAXUSDT",
    "LTCUSDT",
  ],
  forex: [
    "EURUSD",
    "GBPUSD",
    "USDJPY",
    "AUDUSD",
    "USDCAD",
    "USDCHF",
    "NZDUSD",
    "EURGBP",
    "XAUUSD",
    "NAS100",
    "GER40",
  ],
};

const RISK_PROFILES: Record<
  RiskProfile,
  { title: string; body: string; positionSizePct: number; stopLossPct: number; takeProfitPct: number }
> = {
  conservative: {
    title: "Conservador",
    body: "Mitad de capital por operación y stop ajustado. Menos vaivén, menos potencial.",
    positionSizePct: 50,
    stopLossPct: 1.5,
    takeProfitPct: 3,
  },
  balanced: {
    title: "Equilibrado",
    body: "Capital completo por operación, stop 2% y objetivo 4%. El punto de partida habitual.",
    positionSizePct: 100,
    stopLossPct: 2,
    takeProfitPct: 4,
  },
  aggressive: {
    title: "Agresivo",
    body: "Stop 3% y objetivo 6%. Más recorrido, pero también más drawdown.",
    positionSizePct: 100,
    stopLossPct: 3,
    takeProfitPct: 6,
  },
};

const STEPS = ["Estilo", "Mercado", "Temporalidad", "Riesgo", "Resultado"];

export function OnboardingWizard({ authenticated }: { authenticated: boolean }) {
  const t = useT();
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [template, setTemplate] = useState<TemplateId>("trend");
  const [market, setMarket] = useState<Market>("crypto");
  const [symbol, setSymbol] = useState("BTCUSDT");
  const [timeframe, setTimeframe] = useState<Timeframe>("1h");
  const [riskProfile, setRiskProfile] = useState<RiskProfile>("balanced");
  const [result, setResult] = useState<WizardResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const strategy = useMemo(() => {
    const next = cloneStrategy(TEMPLATES[template].strategy);
    const risk = RISK_PROFILES[riskProfile];
    next.market = market;
    next.symbol = symbol;
    next.timeframe = timeframe;
    next.name = `${next.name} · ${displaySymbol(symbol)} ${timeframe}`;
    next.risk = {
      ...next.risk,
      positionSizePct: risk.positionSizePct,
      stopLossPct: risk.stopLossPct,
      takeProfitPct: risk.takeProfitPct,
      stopLossMode: "percent",
      takeProfitMode: "percent",
      trailingMode: "none",
      trailingTakeProfitMode: "none",
      maxBarsInTrade: null,
    };
    return next;
  }, [template, market, symbol, timeframe, riskProfile]);

  const changeMarket = (next: Market) => {
    setMarket(next);
    setSymbol(SYMBOLS[next][0]);
  };

  const run = async () => {
    const validation = validateStrategy(strategy);
    if (!validation.ok) {
      setError(validation.errors.join(" "));
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch("/api/backtest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          strategy: validation.strategy,
          bars: 1500,
          dataSource: "real",
        }),
      });
      const data = (await response.json().catch(() => null)) as
        | WizardResult
        | { error?: string }
        | null;

      if (!response.ok || !data || "error" in data) {
        setError(
          (data && "error" in data && data.error) ||
            t("No se pudo ejecutar el backtest."),
        );
        return;
      }

      setResult(data as WizardResult);
    } catch {
      setError(t("Fallo de red al llamar al motor de backtesting."));
    } finally {
      setLoading(false);
    }
  };

  const openLab = () => {
    saveLabDraft(strategy);
    router.push("/lab");
  };

  const save = async () => {
    if (!authenticated) {
      router.push("/login?next=/empezar");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/strategies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          definition: strategy,
          name: strategy.name,
          message: "Creada desde el asistente de 5 pasos",
        }),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; strategyId?: string; error?: string }
        | null;

      if (!response.ok || !data?.ok || !data.strategyId) {
        setError(data?.error ?? t("No se pudo guardar la estrategia."));
        return;
      }

      router.push(`/strategies/${data.strategyId}`);
    } catch {
      setError(t("Fallo de red al guardar."));
    } finally {
      setSaving(false);
    }
  };

  const reset = () => {
    setStep(1);
    setResult(null);
    setError(null);
  };

  return (
    <div className="card-shadow-sm overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="border-b border-line/70 px-5 py-4 sm:px-7">
        <ol className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {STEPS.map((label, index) => {
            const number = index + 1;
            const active = number === step;
            const done = number < step;
            return (
              <li key={label} className="flex items-center gap-2">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full font-mono text-[10px] ${
                    active
                      ? "bg-accent text-paper"
                      : done
                        ? "bg-accent/15 text-accent"
                        : "bg-surface-2 text-muted"
                  }`}
                >
                  {done ? "✓" : number}
                </span>
                <span
                  className={`font-mono text-[9px] uppercase tracking-[0.14em] ${
                    active ? "text-ink" : "text-muted/70"
                  }`}
                >
                  {t(label)}
                </span>
                {number < STEPS.length && (
                  <span className="hidden h-px w-6 bg-line sm:block" />
                )}
              </li>
            );
          })}
        </ol>
      </div>

      <div className="px-5 py-6 sm:px-7">
        {step === 1 && (
          <Step
            title={t("¿Qué estilo quieres probar?")}
            intro={t(
              "Elige un punto de partida. Luego puedes cambiar indicadores, riesgo y mercado en el laboratorio.",
            )}
          >
            <div className="grid gap-3 md:grid-cols-3">
              {(Object.keys(TEMPLATES) as TemplateId[]).map((id) => {
                const item = TEMPLATES[id];
                const active = template === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTemplate(id)}
                    className={`rounded-xl border p-4 text-left transition ${
                      active
                        ? "border-accent bg-accent/[0.05]"
                        : "border-line bg-surface hover:border-accent/40"
                    }`}
                  >
                    <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-accent-2">
                      {t(item.tag)}
                    </span>
                    <span className="mt-1 block font-display text-[19px] text-ink">
                      {t(item.title)}
                    </span>
                    <span className="mt-2 block text-[12px] leading-relaxed text-muted">
                      {t(item.body)}
                    </span>
                  </button>
                );
              })}
            </div>
          </Step>
        )}

        {step === 2 && (
          <Step
            title={t("¿En qué mercado?")}
            intro={t(
              "Cripto cotiza 24/7; forex y metales dependen del horario del bróker. El mismo motor sirve para ambos.",
            )}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              {(["crypto", "forex"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => changeMarket(value)}
                  className={`rounded-xl border p-4 text-left transition ${
                    market === value
                      ? "border-accent bg-accent/[0.05]"
                      : "border-line bg-surface hover:border-accent/40"
                  }`}
                >
                  <span className="font-display text-[19px] text-ink">
                    {value === "crypto" ? t("Cripto") : t("Forex y metales")}
                  </span>
                  <span className="mt-1 block text-[12px] leading-relaxed text-muted">
                    {value === "crypto"
                      ? t("Binance, velas 24/7, más volatilidad.")
                      : t("Yahoo Finance, horario de mercado y spreads distintos.")}
                  </span>
                </button>
              ))}
            </div>
            <label className="mt-4 block">
              <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted/70">
                {t("Símbolo")}
              </span>
              <select
                value={symbol}
                onChange={(event) => setSymbol(event.target.value)}
                className="field mt-1"
              >
                {SYMBOLS[market].map((item) => (
                  <option key={item} value={item}>
                    {displaySymbol(item)}
                  </option>
                ))}
              </select>
            </label>
          </Step>
        )}

        {step === 3 && (
          <Step
            title={t("¿Qué temporalidad?")}
            intro={t(
              "Más corta = más operaciones y más ruido. Para una primera prueba, 1h suele ser un buen equilibrio.",
            )}
          >
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(["15m", "1h", "4h", "1d"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setTimeframe(value)}
                  className={`rounded-xl border px-4 py-5 text-center font-mono text-[15px] transition ${
                    timeframe === value
                      ? "border-accent bg-accent/[0.05] text-accent"
                      : "border-line bg-surface text-ink hover:border-accent/40"
                  }`}
                >
                  {value}
                </button>
              ))}
            </div>
          </Step>
        )}

        {step === 4 && (
          <Step
            title={t("¿Cuánto riesgo por operación?")}
            intro={t(
              "No es una recomendación financiera: es el tamaño que usarás en la simulación. Empieza conservador si tienes dudas.",
            )}
          >
            <div className="grid gap-3 md:grid-cols-3">
              {(Object.keys(RISK_PROFILES) as RiskProfile[]).map((id) => {
                const item = RISK_PROFILES[id];
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setRiskProfile(id)}
                    className={`rounded-xl border p-4 text-left transition ${
                      riskProfile === id
                        ? "border-accent bg-accent/[0.05]"
                        : "border-line bg-surface hover:border-accent/40"
                    }`}
                  >
                    <span className="font-display text-[18px] text-ink">
                      {t(item.title)}
                    </span>
                    <span className="mt-1 block text-[12px] leading-relaxed text-muted">
                      {t(item.body)}
                    </span>
                    <span className="mt-2 block font-mono text-[10px] text-accent">
                      {item.positionSizePct}% · SL {item.stopLossPct}% · TP{" "}
                      {item.takeProfitPct}%
                    </span>
                  </button>
                );
              })}
            </div>
          </Step>
        )}

        {step === 5 && (
          <div>
            <div className="flex flex-col gap-2 border-b border-line/60 pb-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="font-display text-[26px] text-ink">
                  {t("Tu estrategia, lista para probar")}
                </h2>
                <p className="mt-1 text-[12px] leading-relaxed text-muted">
                  {strategy.market} · {displaySymbol(strategy.symbol)} · {strategy.timeframe} ·{" "}
                  {RISK_PROFILES[riskProfile].positionSizePct}% · SL{" "}
                  {RISK_PROFILES[riskProfile].stopLossPct}% · TP{" "}
                  {RISK_PROFILES[riskProfile].takeProfitPct}%
                </p>
              </div>
              <button
                type="button"
                onClick={run}
                disabled={loading}
                className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-50"
              >
                {loading ? t("Ejecutando…") : t("Ejecutar backtest")}
              </button>
            </div>

            {error && (
              <p className="mt-3 rounded-lg border border-down/30 bg-down/[0.05] px-3 py-2 text-[12px] text-down">
                {error}
              </p>
            )}

            {result ? (
              <div className="mt-5 flex flex-col gap-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <Metric
                    label={t("Retorno neto")}
                    value={formatPct(result.metrics.netProfitPct)}
                    tone={result.metrics.netProfitPct >= 0 ? "up" : "down"}
                  />
                  <Metric
                    label={t("Drawdown máx.")}
                    value={`${formatNumber(result.metrics.maxDrawdownPct)}%`}
                    tone="down"
                  />
                  <Metric
                    label={t("Buy & hold")}
                    value={formatPct(result.benchmark?.returnPct ?? 0)}
                  />
                  <Metric
                    label={t("Operaciones")}
                    value={String(result.metrics.totalTrades)}
                  />
                </div>

                <ExplainResult result={result} />

                <EquityChart
                  points={result.equityCurve}
                  benchmark={result.benchmarkEquityCurve}
                  initialEquity={result.initialEquity}
                />

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={openLab}
                    className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90"
                  >
                    {t("Abrir en el laboratorio")}
                  </button>
                  <button
                    type="button"
                    onClick={save}
                    disabled={saving}
                    className="rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent disabled:opacity-50"
                  >
                    {saving
                      ? t("Guardando…")
                      : authenticated
                        ? t("Guardar estrategia")
                        : t("Entrar para guardar")}
                  </button>
                  <button
                    type="button"
                    onClick={reset}
                    className="text-[12px] text-muted underline decoration-line underline-offset-2 hover:text-ink"
                  >
                    {t("Empezar de nuevo")}
                  </button>
                  {!authenticated && (
                    <Link
                      href="/lab"
                      className="text-[12px] text-muted underline decoration-line underline-offset-2 hover:text-ink"
                    >
                      {t("Seguir sin cuenta en el laboratorio")}
                    </Link>
                  )}
                </div>

                <p className="text-[10px] leading-relaxed text-muted/60">
                  {t(
                    "Datos reales cuando el proveedor responde; si falla, el resultado lo avisa. El backtest no garantiza el futuro.",
                  )}
                </p>
              </div>
            ) : (
              <div className="mt-6 rounded-xl border border-dashed border-line bg-surface-2/30 p-6 text-center">
                <p className="font-display text-[20px] text-ink">
                  {t("Pulsa «Ejecutar backtest» para ver el resultado")}
                </p>
                <p className="mx-auto mt-2 max-w-md text-[12px] leading-relaxed text-muted">
                  {t(
                    "Se usarán 1.500 velas reales y los costes por defecto de la plantilla. Tarda unos segundos.",
                  )}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-line/70 px-5 py-4 sm:px-7">
        <button
          type="button"
          onClick={() => setStep((current) => Math.max(1, current - 1))}
          disabled={step === 1}
          className="rounded-full border border-line bg-surface px-4 py-2 text-[12px] text-ink transition hover:border-accent/40 disabled:opacity-40"
        >
          {t("Atrás")}
        </button>
        <p className="font-mono text-[10px] text-muted/60">
          {step}/5
        </p>
        <button
          type="button"
          onClick={() => setStep((current) => Math.min(5, current + 1))}
          disabled={step === 5}
          className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-40"
        >
          {t("Siguiente")}
        </button>
      </div>
    </div>
  );
}

function Step({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <h2 className="font-display text-[26px] text-ink">{title}</h2>
      <p className="mt-1 max-w-2xl text-[12px] leading-relaxed text-muted">
        {intro}
      </p>
      <div className="mt-5">{children}</div>
    </div>
  );
}

function Metric({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "up" | "down";
}) {
  return (
    <div className="rounded-xl border border-line/70 bg-surface-2/40 px-3 py-2.5">
      <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/60">
        {label}
      </p>
      <p
        className={`mt-1 font-mono text-[16px] ${
          tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-ink"
        }`}
      >
        {value}
      </p>
    </div>
  );
}
