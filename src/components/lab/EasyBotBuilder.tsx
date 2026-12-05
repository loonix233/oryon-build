"use client";

import Link from "next/link";
import { useState } from "react";
import { useT } from "@/components/I18nProvider";
import { CRYPTO_SYMBOLS, FOREX_SYMBOLS, displaySymbol } from "@/lib/market/symbols";
import {
  TRADING_MODELS,
  modelInfo,
  type ModelSupport,
} from "@/lib/strategy/models";
import type { Strategy, TradingModel } from "@/lib/strategy/schema";
import type { EasyFrequency } from "@/lib/strategy/easy-frequency";
import { indicatorLabel } from "@/lib/strategy/indicator-meta";
import { groupLabel } from "@/lib/strategy/describe";

export type EasyRiskProfile = "conservative" | "balanced" | "aggressive";
export type EasyGoal = "balanced" | "profit" | "winRate";

export interface EasyBotInput {
  market: Strategy["market"];
  symbol: string;
  timeframe: Strategy["timeframe"];
  model: TradingModel;
  risk: EasyRiskProfile;
  goal: EasyGoal;
  frequency: EasyFrequency;
}

export const EASY_RISK_PROFILES: Record<
  EasyRiskProfile,
  { label: string; riskPct: number; maxLeverage: number; note: string }
> = {
  conservative: {
    label: "Conservador",
    riskPct: 0.5,
    maxLeverage: 1,
    note: "Arriesga poco por operación. Menos ganancias, menos sustos.",
  },
  balanced: {
    label: "Equilibrado",
    riskPct: 1,
    maxLeverage: 2,
    note: "El punto medio: 1 % del capital por operación.",
  },
  aggressive: {
    label: "Agresivo",
    riskPct: 2,
    maxLeverage: 5,
    note: "Busca más recorrido con más riesgo. Una racha mala pesa más.",
  },
};

interface EasyBotBuilderProps {
  authenticated: boolean;
  loading: boolean;
  onGenerate: (
    input: EasyBotInput,
  ) => Promise<{ strategy: Strategy; notes: string } | null>;
  onOptimize: (
    strategy: Strategy,
    goal: EasyGoal,
    frequency: EasyFrequency,
  ) => Promise<{ strategy: Strategy; notice: string } | null>;
  onRun: (strategy: Strategy) => void;
  onDeploy: (strategy: Strategy) => Promise<void>;
  onSwitchExpert: () => void;
}

const SUPPORT_LABEL: Record<ModelSupport, string> = {
  full: "Simulable",
  approx: "Aproximado",
  label: "Solo etiqueta",
};

const TIMEFRAMES = ["1m", "5m", "15m", "1h", "4h", "1d"] as const;

export function EasyBotBuilder({
  authenticated,
  loading,
  onGenerate,
  onOptimize,
  onRun,
  onDeploy,
  onSwitchExpert,
}: EasyBotBuilderProps) {
  const t = useT();
  const [market, setMarket] = useState<Strategy["market"]>("crypto");
  const [symbol, setSymbol] = useState("BTCUSDT");
  const [model, setModel] = useState<TradingModel>("trendFollowing");
  const [timeframe, setTimeframe] = useState<Strategy["timeframe"]>(
    modelInfo("trendFollowing").timeframe,
  );
  const [risk, setRisk] = useState<EasyRiskProfile>("balanced");
  const [goal, setGoal] = useState<EasyGoal>("winRate");
  const [frequency, setFrequency] = useState<EasyFrequency>("balanced");
  const [supportOpen, setSupportOpen] = useState(false);
  const [optimize, setOptimize] = useState(true);
  const [busy, setBusy] = useState<"generate" | "optimize" | null>(null);
  const [error, setError] = useState("");
  const [notes, setNotes] = useState("");
  const [generated, setGenerated] = useState<Strategy | null>(null);
  const [notice, setNotice] = useState("");
  const [deploying, setDeploying] = useState(false);

  const info = modelInfo(model);
  const profile = EASY_RISK_PROFILES[risk];
  const symbols = market === "crypto" ? CRYPTO_SYMBOLS : FOREX_SYMBOLS;
  const availableModels = TRADING_MODELS.filter(
    (item) => item.support !== "label",
  );

  const changeMarket = (next: Strategy["market"]) => {
    setMarket(next);
    setSymbol(next === "crypto" ? CRYPTO_SYMBOLS[0] : FOREX_SYMBOLS[0]);
  };

  const changeSymbol = (next: string) => {
    setSymbol(next);
    // El perfil del 84 % está validado en oro 1h. Si el objetivo es acertar,
    // se elige esa temporalidad por defecto; el usuario puede cambiarla.
    if (/XAU/i.test(next) && goal === "winRate") setTimeframe("1h");
  };

  const changeGoal = (next: EasyGoal) => {
    setGoal(next);
    if (/XAU/i.test(symbol) && next === "winRate") setTimeframe("1h");
  };

  const changeModel = (next: TradingModel) => {
    setModel(next);
    setTimeframe(
      /XAU/i.test(symbol) && goal === "winRate"
        ? "1h"
        : modelInfo(next).timeframe,
    );
    setSupportOpen(false);
  };

  const deploy = async () => {
    if (!generated || deploying) return;
    setDeploying(true);
    setError("");
    try {
      await onDeploy(generated);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t("No se pudo guardar el bot para operar."),
      );
    } finally {
      setDeploying(false);
    }
  };

  const generate = async () => {
    if (!authenticated || busy) return;
    setBusy("generate");
    setError("");
    setNotes("");
    setNotice("");
    setGenerated(null);

    try {
      const result = await onGenerate({
        market,
        symbol,
        timeframe,
        model,
        risk,
        goal,
        frequency,
      });
      if (!result) return;

      let finalStrategy = result.strategy;
      setGenerated(finalStrategy);
      setNotes(result.notes);

      if (optimize) {
        setBusy("optimize");
        const optimized = await onOptimize(finalStrategy, goal, frequency);
        if (optimized) {
          finalStrategy = optimized.strategy;
          setGenerated(finalStrategy);
          setNotice(optimized.notice);
        }
      }

      onRun(finalStrategy);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t("No se pudo crear el bot."),
      );
    } finally {
      setBusy(null);
    }
  };

  return (
    <aside className="flex flex-col gap-4">
      <section className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface">
        <div className="border-b border-line/70 p-5">
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-accent">
            {t("modo fácil")}
          </p>
          <h2 className="mt-2 font-display text-[24px] leading-none text-ink">
            {t("Crear un bot con IA")}
          </h2>
          <p className="mt-2 text-[12px] leading-[1.7] text-muted">
            {t(
              "Elige el activo, el tipo de bot y el riesgo. La IA propone la estrategia y el backtest te enseña el resultado real. No garantiza ganancias.",
            )}
          </p>
        </div>

        <div className="flex flex-col gap-4 p-5">
          <label className="flex flex-col gap-1.5 text-[11px] text-muted">
            {t("Activo")}
            <div className="grid grid-cols-2 gap-2">
              <select
                value={market}
                onChange={(event) =>
                  changeMarket(event.target.value as Strategy["market"])
                }
                className="field"
                disabled={!!busy || loading}
              >
                <option value="crypto">{t("Cripto")}</option>
                <option value="forex">{t("Forex")}</option>
              </select>
              <select
                value={symbol}
                onChange={(event) => changeSymbol(event.target.value)}
                className="field"
                disabled={!!busy || loading}
              >
                {symbols.map((item) => (
                  <option key={item} value={item}>
                    {displaySymbol(item)}
                  </option>
                ))}
              </select>
            </div>
          </label>

          <label className="flex flex-col gap-1.5 text-[11px] text-muted">
            {t("Tipo de bot")}
            <select
              value={model}
              onChange={(event) =>
                changeModel(event.target.value as TradingModel)
              }
              className="field"
              disabled={!!busy || loading}
            >
              {availableModels.map((item) => (
                <option key={item.id} value={item.id}>
                  {t(item.label)}
                </option>
              ))}
            </select>
            <span className="text-[10.5px] leading-relaxed text-muted/70">
              {info.tagline}
            </span>
          </label>

          <label className="flex flex-col gap-1.5 text-[11px] text-muted">
            {t("Perfil de riesgo")}
            <select
              value={risk}
              onChange={(event) =>
                setRisk(event.target.value as EasyRiskProfile)
              }
              className="field"
              disabled={!!busy || loading}
            >
              {Object.entries(EASY_RISK_PROFILES).map(([id, item]) => (
                <option key={id} value={id}>
                  {t(item.label)}
                </option>
              ))}
            </select>
            <span className="text-[10.5px] leading-relaxed text-muted/70">
              {t(profile.note)}
            </span>
          </label>

          <label className="flex flex-col gap-1.5 text-[11px] text-muted">
            {t("Objetivo")}
            <select
              value={goal}
              onChange={(event) => changeGoal(event.target.value as EasyGoal)}
              className="field"
              disabled={!!busy || loading}
            >
              <option value="balanced">{t("Equilibrado")}</option>
              <option value="profit">{t("Más beneficio")}</option>
              <option value="winRate">{t("Más aciertos")}</option>
            </select>
            <span className="text-[10.5px] leading-relaxed text-muted/70">
              {goal === "profit"
                ? t("Elige la combinación con mayor retorno validado.")
                : goal === "winRate"
                  ? t("Elige la combinación con más aciertos y beneficio positivo.")
                  : t("Equilibra aciertos, beneficio y drawdown.")}
            </span>
          </label>

          <label className="flex flex-col gap-1.5 text-[11px] text-muted">
            {t("Frecuencia de entrada")}
            <select
              value={frequency}
              onChange={(event) =>
                setFrequency(event.target.value as EasyFrequency)
              }
              className="field"
              disabled={!!busy || loading}
            >
              <option value="balanced">{t("Equilibrada (más acierto)")}</option>
              <option value="max">{t("Alta (más operaciones)")}</option>
            </select>
            <span className="text-[10.5px] leading-relaxed text-muted/70">
              {frequency === "max"
                ? t(
                    "RSI de 24 velas cruzando 47/53 con filtro de EMA 200. En oro 5m dio unas 2,6 operaciones al día y 61 % de acierto en la muestra. Más operaciones siempre implica menos acierto; el backtest de tu activo manda.",
                  )
                : t(
                    "Mantiene las reglas originales de alta probabilidad. En oro 1h dio hasta un 86 % de acierto histórico; son menos operaciones, pero más selectivas.",
                  )}
            </span>
          </label>

          <label className="flex flex-col gap-1.5 text-[11px] text-muted">
            {t("Temporalidad")}
            <select
              value={timeframe}
              onChange={(event) =>
                setTimeframe(event.target.value as Strategy["timeframe"])
              }
              disabled={!!busy || loading}
              className="field"
              aria-label={t("Temporalidad")}
            >
              {TIMEFRAMES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            <span className="text-[10px] leading-relaxed text-muted/70">
              {t(
                "Se usa en el backtest, el EA y el despliegue; el modelo no la cambia.",
              )}
            </span>
          </label>

          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[8.5px] uppercase tracking-[0.08em] text-muted">
            <button
              type="button"
              onClick={() => setSupportOpen((current) => !current)}
              className={`rounded-full border px-2 py-0.5 uppercase transition ${
                info.support === "full"
                  ? "border-up/40 bg-up/10 text-up hover:bg-up/15"
                  : "border-accent/40 bg-accent/5 text-accent hover:bg-accent/10"
              }`}
            >
              {t("Soporte")}: {t(SUPPORT_LABEL[info.support])}
            </button>
          </div>
          {supportOpen ? (
            <p className="rounded-lg border border-line bg-surface-2/60 px-3 py-2 text-[10.5px] leading-relaxed text-muted">
              {info.support === "full"
                ? t("El motor puede simular este modelo en backtest.")
                : t(
                    "Es una aproximación: el backtest no reproduce el modelo real.",
                  )}
            </p>
          ) : null}

          <label className="flex items-center justify-between gap-3 text-[11px] text-ink">
            <span>{t("Optimizar win rate y rentabilidad")}</span>
            <input
              type="checkbox"
              checked={optimize}
              onChange={(event) => setOptimize(event.target.checked)}
              disabled={!!busy || loading}
              className="h-4 w-4 disabled:opacity-40"
            />
          </label>
          <p className="text-[10px] leading-relaxed text-muted/70">
            {t(
              "Prueba varias combinaciones y elige la de mejor calidad: win rate alto con beneficio positivo y drawdown controlado. Es histórico y puede sobreajustar; úsalo como punto de partida, no como promesa.",
            )}
          </p>

          {!authenticated ? (
            <Link
              href="/login?next=/lab"
              className="rounded-full bg-accent px-4 py-2.5 text-center text-[12px] font-medium text-paper transition hover:bg-accent/90"
            >
              {t("Entra para crear el bot con IA")}
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => void generate()}
              disabled={!!busy || loading}
              className="rounded-full bg-accent px-4 py-2.5 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-50"
            >
              {busy === "generate"
                ? t("Creando bot…")
                : busy === "optimize"
                  ? t("Optimizando…")
                  : loading
                    ? t("Calculando…")
                    : t("Crear bot con IA")}
            </button>
          )}

          {error ? (
            <p className="rounded-lg border border-down/30 bg-down/5 px-3 py-2 text-[11px] leading-relaxed text-down">
              {error}
            </p>
          ) : null}

          {notice ? (
            <p className="rounded-lg border border-accent/30 bg-accent/5 px-3 py-2 text-[11px] leading-relaxed text-accent">
              {notice}
            </p>
          ) : null}

          {generated ? (
            <div className="rounded-lg border border-up/30 bg-up/[0.04] p-3">
              <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-up">
                {t("bot creado")}
              </p>
              <p className="mt-1 text-[12px] font-medium text-ink">
                {t(generated.name)}
              </p>
              <p className="mt-1 font-mono text-[10px] text-muted">
                {displaySymbol(generated.symbol)} · {generated.timeframe} ·{" "}
                {t(info.label)}
              </p>
              {notes ? (
                <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
                  {notes}
                </p>
              ) : null}
              <div className="mt-2 flex flex-wrap gap-1.5">
                {generated.indicators.map((indicator) => (
                  <span
                    key={indicator.id}
                    className="rounded-full border border-line bg-surface px-2 py-0.5 font-mono text-[8.5px] text-muted"
                  >
                    {indicatorLabel(indicator)}
                  </span>
                ))}
              </div>
              <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
                <strong className="text-ink">{t("Entrada")}:</strong>{" "}
                {groupLabel(generated.entry.long, generated.indicators) ||
                  groupLabel(generated.entry.short, generated.indicators) ||
                  t("sin definir")}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void deploy()}
                  disabled={!!busy || loading || deploying}
                  className="rounded-full bg-accent px-3 py-1.5 text-[10.5px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-40"
                >
                  {deploying
                    ? t("Guardando bot…")
                    : t("Ejecutar en mi cuenta")}
                </button>
                <button
                  type="button"
                  onClick={() => onRun(generated)}
                  disabled={!!busy || loading}
                  className="rounded-full border border-up/40 bg-up/10 px-3 py-1.5 text-[10.5px] text-up transition hover:bg-up/15 disabled:opacity-40"
                >
                  {t("Probar otra vez")}
                </button>
                <button
                  type="button"
                  onClick={onSwitchExpert}
                  className="rounded-full border border-line px-3 py-1.5 text-[10.5px] text-ink transition hover:border-accent/40 hover:text-accent"
                >
                  {t("Abrir en experto")}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </aside>
  );
}
