"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AiOperatorPanel } from "@/components/AiOperatorPanel";
import { AiStrategyDialog } from "@/components/AiStrategyDialog";
import { ExportMql5Dialog } from "@/components/ExportMql5Dialog";
import {
  ImportStrategyErrorDialog,
  type ImportProblem,
} from "@/components/ImportStrategyErrorDialog";
import { ExplainResult } from "@/components/ExplainResult";
import { DeployDialog } from "@/components/DeployDialog";
import { RigorPanel } from "@/components/RigorPanel";
import { ConditionEditor } from "@/components/ConditionEditor";
import { FieldHelp } from "@/components/FieldHelp";
import dynamic from "next/dynamic";
import { ResultChart } from "@/components/ResultChart";
import { RetryNotice } from "@/components/RetryNotice";
import { RobustnessPanel, type RobustnessState } from "@/components/RobustnessPanel";
import {
  retryAfterSeconds,
  useRetryCountdown,
} from "@/components/useRetryCountdown";
import type { AiChartPlan } from "@/lib/ai/chart-plan";
import type { BacktestMetrics, BacktestResult, ChartCandle } from "@/lib/backtest/types";
import { monteCarlo, type WalkForwardResponse } from "@/lib/backtest/robustness";
import { formatNumber, formatPct } from "@/lib/format";
import type {
  ConditionGroup,
  ConditionNode,
  IndicatorKind,
  IndicatorSpec,
  Operand,
  Strategy,
  TradingModel,
} from "@/lib/strategy/schema";
import {
  DEFAULT_TIME_FILTER,
  validateStrategy,
  type Session,
} from "@/lib/strategy/schema";
import { cloneStrategy, strategyPresets } from "@/lib/strategy/presets";
import {
  DEFAULT_MODEL,
  TRADING_MODELS,
  applyModelSettings,
  loadModelTemplate,
  modelInfo,
  modelTemplate,
} from "@/lib/strategy/models";
import { CRYPTO_SYMBOLS, FOREX_SYMBOLS, displaySymbol } from "@/lib/market/symbols";
import {
  EasyBotBuilder,
  EASY_RISK_PROFILES,
  type EasyBotInput,
  type EasyGoal,
} from "@/components/lab/EasyBotBuilder";
import { applyOptimization } from "@/lib/backtest/optimize";
import {
  applyEasyFrequency,
  type EasyFrequency,
} from "@/lib/strategy/easy-frequency";
import {
  EASY_WIN_RATE_MIN_TRADES,
  buildEasyAxes,
  isProfitableCandidate,
  meetsEasyQualityTarget,
  pickBetterCandidate,
} from "@/lib/strategy/easy-optimize";
import { LAB_DRAFT_KEY } from "@/lib/strategy/draft";
import { downloadStrategyJson, parseStrategyImport } from "@/lib/strategy/transfer";
import {
  INDICATOR_CATEGORIES,
  INDICATOR_META,
  editableParamFields,
  indicatorKindSlug,
  indicatorLabel,
  indicatorParams,
} from "@/lib/strategy/indicator-meta";
import { HELP } from "@/lib/ui/help";
import { useT } from "@/components/I18nProvider";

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
/** Muestra mínima del modo fácil: más velas que el backtest manual por defecto. */
const EASY_BARS = 5_000;

/** Temporalidades que tienen sentido para cada tipo de bot. */
const EASY_TIMEFRAME_POOL: Partial<Record<TradingModel, Strategy["timeframe"][]>> = {
  scalping: ["1m", "5m", "15m"],
  dayTrading: ["5m", "15m", "1h"],
  swing: ["1h", "4h", "1d"],
  trendFollowing: ["1h", "4h", "1d"],
  position: ["4h", "1d"],
  grid: ["5m", "15m", "1h"],
};

/** La temporalidad elegida primero, luego alternativas, máximo tres. */
function easyTimeframeCandidates(strategy: Strategy): Strategy["timeframe"][] {
  const pool = EASY_TIMEFRAME_POOL[strategy.model ?? DEFAULT_MODEL] ?? [];
  return [...new Set([strategy.timeframe, ...pool])].slice(0, 3);
}

const SECTION_TITLE =
  "mb-4 font-mono text-[10px] uppercase tracking-[0.22em] text-muted";

/** Texto de búsqueda sin mayúsculas ni tildes. */
function searchKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

type LabResult = BacktestResult & {
  dataSource: "real" | "synthetic";
  provider: string;
  barsUsed: number;
  datasetId: string | null;
  candles: ChartCandle[];
};

interface SavedState {
  strategyId: string;
  versionId: string;
  version: number;
  name: string;
}

const OptimizePanel = dynamic(
  () => import("@/components/OptimizePanel").then((mod) => mod.OptimizePanel),
  {
    loading: () => (
      <div className="h-24 animate-pulse rounded-xl border border-line bg-surface-2/60" />
    ),
  },
);

interface StrategyLabProps {
  initialStrategy?: Strategy;
  initialSaved?: SavedState | null;
  /** Sin sesión se puede editar y calcular, pero no guardar ni usar la IA. */
  authenticated: boolean;
}

export function StrategyLab({
  initialStrategy,
  initialSaved = null,
  authenticated,
}: StrategyLabProps) {
  const t = useT();
  const [strategy, setStrategy] = useState<Strategy>(() =>
    cloneStrategy(initialStrategy ?? strategyPresets[0]),
  );
  const [labMode, setLabMode] = useState<"easy" | "expert">(
    initialSaved ? "expert" : "easy",
  );
  const [indicatorQuery, setIndicatorQuery] = useState("");
  const [bars, setBars] = useState(1_500);
  const [dataSource, setDataSource] = useState<"real" | "synthetic">("real");
  const [result, setResult] = useState<LabResult | null>(null);
  const [trials, setTrials] = useState(1);
  const [plan, setPlan] = useState<AiChartPlan | null>(null);
  const [robustness, setRobustness] = useState<RobustnessState | null>(null);
  const runToken = useRef(0);
  const [error, setError] = useState<string | null>(null);
  const [issues, setIssues] = useState<string[]>([]);
  const [importProblem, setImportProblem] = useState<ImportProblem | null>(null);
  const [loading, setLoading] = useState(false);
  const retry = useRetryCountdown();
  const [aiOpen, setAiOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [deployTarget, setDeployTarget] = useState<{
    versionId: string;
    version: number;
    name: string;
    strategy: Strategy;
  } | null>(null);

  const [saved, setSaved] = useState<SavedState | null>(initialSaved);
  const [savedSnapshot, setSavedSnapshot] = useState<string | null>(() =>
    initialStrategy ? JSON.stringify(initialStrategy) : null,
  );
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveName, setSaveName] = useState(strategy.name);
  const [saveMessage, setSaveMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveIssues, setSaveIssues] = useState<string[]>([]);
  const [runRecord, setRunRecord] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const draftReady = useRef(false);
  const restoringDraft = useRef<string | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const dirty = saved !== null && savedSnapshot !== JSON.stringify(strategy);

  /**
   * El borrador vive en sessionStorage para sobrevivir al viaje a /login y
   * volver: quien prueba el laboratorio sin cuenta no pierde lo que escribió
   * cuando decide entrar para guardarlo. Se restaura una sola vez, después de
   * hidratar, para que el HTML del servidor y el del cliente coincidan.
   */
  useEffect(() => {
    if (!initialSaved) {
      try {
        const raw = window.sessionStorage.getItem(LAB_DRAFT_KEY);
        if (raw) {
          const validation = validateStrategy(JSON.parse(raw));
          if (validation.ok) {
            restoringDraft.current = JSON.stringify(validation.strategy);
            // eslint-disable-next-line react-hooks/set-state-in-effect -- restauración única tras hidratar
            setStrategy(validation.strategy);
          }
        }
      } catch {
        // Un borrador corrupto no debe romper el editor.
      }
    }

    draftReady.current = true;
  }, [initialSaved]);

  useEffect(() => {
    if (!draftReady.current) return;

    const snapshot = JSON.stringify(strategy);

    // Espera a que el borrador restaurado llegue al estado: si escribiéramos
    // en el primer render, el preset pisaría el borrador antes de restaurarlo.
    if (restoringDraft.current !== null) {
      if (restoringDraft.current !== snapshot) return;
      restoringDraft.current = null;
    }

    try {
      if (saved) {
        window.sessionStorage.removeItem(LAB_DRAFT_KEY);
      } else {
        window.sessionStorage.setItem(LAB_DRAFT_KEY, snapshot);
      }
    } catch {
      // Si el navegador bloquea sessionStorage, el editor sigue funcionando.
    }
  }, [saved, strategy]);

  const update = <K extends keyof Strategy>(
    key: K,
    value: Strategy[K],
  ): void => {
    setStrategy((current) => ({ ...current, [key]: value }));
  };

  const updateRisk = <K extends keyof Strategy["risk"]>(
    key: K,
    value: Strategy["risk"][K],
  ) => {
    setStrategy((current) => ({
      ...current,
      risk: { ...current.risk, [key]: value },
    }));
  };

  const updateCost = <K extends keyof Strategy["costs"]>(
    key: K,
    value: Strategy["costs"][K],
  ) => {
    setStrategy((current) => ({
      ...current,
      costs: { ...current.costs, [key]: value },
    }));
  };

  const updateTimeFilter = <K extends keyof NonNullable<Strategy["timeFilter"]>>(
    key: K,
    value: NonNullable<Strategy["timeFilter"]>[K],
  ) => {
    setStrategy((current) => ({
      ...current,
      timeFilter: {
        ...DEFAULT_TIME_FILTER,
        ...current.timeFilter,
        [key]: value,
      },
    }));
  };

  const updateSessionSpread = (session: Session, value: number) => {
    setStrategy((current) => ({
      ...current,
      costs: {
        ...current.costs,
        spreadBySession: {
          asia: 1,
          london: 1,
          overlap: 1,
          newYork: 1,
          offHours: 1,
          ...current.costs.spreadBySession,
          [session]: value,
        },
      },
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

  const setGroup = (
    section: "entry" | "exit",
    side: "long" | "short",
    group: ConditionGroup | null,
  ) => {
    setStrategy((current) => ({
      ...current,
      [section]: { ...current[section], [side]: group },
    }));
  };

  const addIndicator = (kind: IndicatorKind) => {
    setStrategy((current) => {
      const meta = INDICATOR_META[kind];
      const slug = indicatorKindSlug(kind);

      let counter = 1;
      let id = `${slug}_${meta.defaultPeriod}`;
      while (current.indicators.some((indicator) => indicator.id === id)) {
        counter += 1;
        id = `${slug}_${meta.defaultPeriod}_${counter}`;
      }

      const indicator: IndicatorSpec = {
        id,
        kind,
        period: meta.defaultPeriod,
        source: "close",
      };
      if (meta.defaultPeriod2 !== undefined) {
        indicator.period2 = meta.defaultPeriod2;
      }
      if (meta.defaultPeriod3 !== undefined) {
        indicator.period3 = meta.defaultPeriod3;
      }
      if (meta.defaultMultiplier !== undefined) {
        indicator.multiplier = meta.defaultMultiplier;
      }

      return {
        ...current,
        indicators: [...current.indicators, indicator],
      };
    });
  };

  const updateIndicatorParam = (
    id: string,
    field: "period" | "period2" | "period3" | "multiplier",
    value: number,
  ) => {
    setStrategy((current) => ({
      ...current,
      indicators: current.indicators.map((indicator) =>
        indicator.id === id ? { ...indicator, [field]: value } : indicator,
      ),
    }));
  };

  const removeIndicator = (id: string) => {
    setStrategy((current) => ({
      ...current,
      indicators: current.indicators.filter(
        (indicator) => indicator.id !== id,
      ),
      entry: {
        long: stripIndicatorReferences(current.entry.long, id),
        short: stripIndicatorReferences(current.entry.short, id),
      },
      exit: {
        long: stripIndicatorReferences(current.exit.long, id),
        short: stripIndicatorReferences(current.exit.short, id),
      },
    }));
  };

  /**
   * Cualquier cambio en el activo, la temporalidad o la definición deja el
   * resultado anterior fuera de contexto: mejor vaciarlo que enseñar un
   * gráfico que ya no corresponde a lo que hay en el formulario.
   */
  const invalidateRun = () => {
    setResult(null);
    setPlan(null);
    setRobustness(null);
    setError(null);
    setIssues([]);
    setRunRecord("idle");
  };

  const changeMarket = (market: Strategy["market"]) => {
    const symbols = market === "crypto" ? CRYPTO_SYMBOLS : FOREX_SYMBOLS;
    setStrategy((current) => ({ ...current, market, symbol: symbols[0] }));
    invalidateRun();
  };

  const changeSymbol = (symbol: string) => {
    setStrategy((current) => ({ ...current, symbol }));
    invalidateRun();
  };

  const changeTimeframe = (timeframe: Strategy["timeframe"]) => {
    setStrategy((current) => ({ ...current, timeframe }));
    invalidateRun();
  };

  const activeModel = strategy.model ?? DEFAULT_MODEL;
  const activeModelInfo = modelInfo(activeModel);
  const modelSupportLabel =
    activeModelInfo.support === "full"
      ? t("Simulable")
      : activeModelInfo.support === "approx"
        ? t("Aproximado")
        : t("Solo etiqueta");
  const modelRiskLabel =
    activeModelInfo.risk === "bajo"
      ? t("Bajo")
      : activeModelInfo.risk === "medio"
        ? t("Medio")
        : activeModelInfo.risk === "alto"
          ? t("Alto")
          : t("Extremo");

  const indicatorSearch = searchKey(indicatorQuery.trim());
  const indicatorMatches = indicatorSearch
    ? Object.values(INDICATOR_META).filter((meta) =>
        searchKey(
          `${meta.label} ${meta.kind} ${meta.description}`,
        ).includes(indicatorSearch),
      )
    : [];

  const changeModel = (model: TradingModel) => {
    setStrategy((current) => ({ ...current, model }));
    setSaveMessage("");
  };

  const applyModelDefaults = () => {
    setStrategy((current) => applyModelSettings(current, activeModel));
    invalidateRun();
    setSaveMessage("");
  };

  const applyModelTemplate = () => {
    if (activeModelInfo.support === "label") return;
    if (
      !window.confirm(
        t(
          "Esto reemplazará los indicadores y condiciones actuales. ¿Continuar?",
        ),
      )
    ) {
      return;
    }
    const next = loadModelTemplate(strategy, activeModel);
    if (!next) return;
    setStrategy(next);
    invalidateRun();
    setSaveMessage("");
  };

  const importFile = async (file?: File) => {
    if (!file) return;

    try {
      let text: string;
      try {
        text = await file.text();
      } catch {
        setImportProblem({
          fileName: file.name,
          message: t("No se pudo leer el archivo."),
          issues: [],
        });
        return;
      }

      let payload: unknown;
      try {
        payload = JSON.parse(text);
      } catch {
        setImportProblem({
          fileName: file.name,
          message: t("El archivo no es JSON válido."),
          issues: [],
        });
        return;
      }

      const parsed = parseStrategyImport(payload);
      if (!parsed.ok) {
        setImportProblem({
          fileName: file.name,
          message: t("El archivo no contiene una estrategia válida de Oryon."),
          issues: parsed.errors,
        });
        return;
      }

      setStrategy(cloneStrategy(parsed.strategy));
      invalidateRun();
      setSaveMessage("");
      setImportProblem(null);
    } catch {
      setImportProblem({
        fileName: file.name,
        message: t("No se pudo leer el archivo."),
        issues: [],
      });
    } finally {
      if (importRef.current) importRef.current.value = "";
    }
  };

  const loadPreset = (name: string) => {
    const preset = strategyPresets.find((item) => item.name === name);
    if (preset) {
      setStrategy(cloneStrategy(preset));
      setResult(null);
      setPlan(null);
      setRobustness(null);
      setError(null);
      setIssues([]);
    }
  };

  const runStrategy = async (target: Strategy, sampleBars = bars) => {
    setLoading(true);
    setError(null);
    setIssues([]);
    setPlan(null);
    setRunRecord("idle");

    const snapshotAtRun = JSON.stringify(target);
    const canRecord = saved !== null && savedSnapshot === snapshotAtRun;

    try {
      const response = await fetch("/api/backtest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ strategy: target, bars: sampleBars, dataSource, trials }),
      });

      const data = await response.json();

      const wait = retryAfterSeconds(response);
      if (wait !== null) {
        retry.start(wait);
        setError(t("Has lanzado muchos cálculos seguidos."));
        setIssues([]);
        setResult(null);
        setRobustness(null);
        return;
      }

      if (!response.ok) {
        setError(data.error ?? "No se pudo ejecutar el backtest.");
        setIssues(Array.isArray(data.issues) ? data.issues : []);
        setResult(null);
        setRobustness(null);
        return;
      }

      const next = data as LabResult;
      setResult(next);

      setRobustness({ status: "loading" });
      const token = runToken.current + 1;
      runToken.current = token;
      const simulations = monteCarlo(next.trades, next.initialEquity, {
        positionSizePct: target.risk.positionSizePct,
      });

      void fetch("/api/walkforward", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ strategy: target, bars: sampleBars, dataSource, folds: 4 }),
      })
        .then(async (analysis) => {
          const payload = await analysis.json();
          if (token !== runToken.current) return;

          setRobustness({
            status: "ready",
            walkForward: analysis.ok
              ? (payload as WalkForwardResponse)
              : null,
            walkForwardError: analysis.ok
              ? undefined
              : (payload.error ?? t("No se pudo completar el walk-forward.")),
            monteCarlo: simulations,
          });
        })
        .catch(() => {
          if (token !== runToken.current) return;

          setRobustness({
            status: "ready",
            walkForward: null,
            walkForwardError: t("No se pudo completar el walk-forward."),
            monteCarlo: simulations,
          });
        });

      if (saved && canRecord) {
        setRunRecord("saving");
        try {
          const stored = await fetch("/api/strategies/run", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              versionId: saved.versionId,
              metrics: next.metrics,
              equityCurve: next.equityCurve,
              dataSource: next.dataSource,
              provider: next.provider,
              symbol: next.symbol,
              timeframe: next.timeframe,
              bars: next.barsUsed,
              datasetId: next.datasetId,
            }),
          });
          setRunRecord(stored.ok ? "saved" : "error");
        } catch {
          setRunRecord("error");
        }
      }
    } catch {
      setError(t("Fallo de red al llamar al motor de backtesting."));
    } finally {
      setLoading(false);
    }
  };

  const run = () => {
    void runStrategy(strategy);
  };

  /**
   * Modo fácil: prepara la base del modelo, pide una propuesta a la IA y
   * devuelve la estrategia. No ejecuta el backtest aquí; lo hace el panel
   * cuando termina (y después de la optimización si se pidió).
   */
  const generateEasyBot = async (
    input: EasyBotInput,
  ): Promise<{ strategy: Strategy; notes: string } | null> => {
    const info = modelInfo(input.model);
    const template = modelTemplate(input.model);
    if (!template) {
      setError(
        t("Este modelo no se puede simular en modo fácil. Prueba otro tipo de bot."),
      );
      return null;
    }

    const profile = EASY_RISK_PROFILES[input.risk];
    setBars(EASY_BARS);
    const prepared = {
      ...cloneStrategy(template),
      model: input.model,
      market: input.market,
      symbol: input.symbol,
      timeframe: input.timeframe,
      name: `${info.label} · ${displaySymbol(input.symbol)}`.slice(0, 80),
      risk: {
        ...template.risk,
        sizingMode: "riskPct" as const,
        riskPerTradePct: profile.riskPct,
        maxLeverage: profile.maxLeverage,
      },
    };

    const prompt = [
      `Crea un bot de tipo ${info.label} para ${input.symbol} (${input.market}) en temporalidad ${input.timeframe}.`,
      `Perfil de riesgo ${profile.label}: arriesga ${profile.riskPct}% del capital por operación, apalancamiento máximo ${profile.maxLeverage}.`,
      `Usa la estrategia base como punto de partida y conserva lo que no sea necesario cambiar.`,
      `Diseña una estrategia de alta probabilidad: combina un filtro de tendencia (EMA, ADX o precio frente a una media) con una entrada de retroceso o agotamiento (RSI, estocástico o Bollinger). No entres contra la tendencia dominante.`,
      `Usa 2 o 3 indicadores y reglas simples. Ajusta el stop y el objetivo a la volatilidad (ATR) o a porcentajes coherentes con la temporalidad; el objetivo debe superar claramente los costes de spread, comisión y deslizamiento.`,
      `Prioriza un win rate alto sin renunciar al beneficio neto: añade una salida clara y evita sobreajustar al histórico. No prometas un porcentaje concreto de aciertos.`,
    ].join(" ");

    try {
      const response = await fetch("/api/ai/strategy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, base: prepared }),
      });
      const data = (await response.json().catch(() => null)) as
        | {
            strategy?: Strategy;
            notes?: string;
            error?: string;
            issues?: string[];
          }
        | null;

      if (!response.ok || !data?.strategy) {
        setError(data?.error ?? t("No se pudo crear el bot."));
        setIssues(Array.isArray(data?.issues) ? data.issues : []);
        return null;
      }

      const next: Strategy = applyEasyFrequency(
        {
          ...data.strategy,
          model: input.model,
          market: input.market,
          symbol: input.symbol,
          timeframe: input.timeframe,
          risk: {
            ...data.strategy.risk,
            sizingMode: "riskPct",
            riskPerTradePct: profile.riskPct,
            maxLeverage: profile.maxLeverage,
          },
        },
        input.frequency,
      );

      setStrategy(next);
      invalidateRun();
      setSaveMessage("");
      return { strategy: next, notes: data.notes ?? "" };
    } catch {
      setError(t("Fallo de red al llamar al asistente."));
      return null;
    }
  };

  /**
   * Optimización del bot fácil: prueba las combinaciones que de verdad usa la
   * plantilla (ATR, porcentajes, velas y periodos) y elige la de mejor calidad
   * histórica: win rate alto con beneficio positivo y drawdown controlado.
   */
  type EasyCandidate = {
    strategy: Strategy;
    params: Record<string, number>;
    metrics: BacktestMetrics;
    score: number;
    validation?: BacktestMetrics;
    validated?: boolean;
  };

  const optimizeCandidate = async (
    base: Strategy,
    timeframes: Strategy["timeframe"][] | undefined,
    goal: EasyGoal,
  ): Promise<EasyCandidate | null> => {
    const axes = buildEasyAxes(base);
    if (axes.length === 0) return null;

    try {
      const response = await fetch("/api/optimize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          strategy: base,
          bars: EASY_BARS,
          dataSource,
          axes,
          objective:
            goal === "profit"
              ? "netProfit"
              : goal === "winRate"
                ? "winRate"
                : "quality",
          timeframes: timeframes ?? easyTimeframeCandidates(base),
          validate: true,
        }),
      });
      const data = (await response.json().catch(() => null)) as
        | {
            results?: Array<{
              params: Record<string, number>;
              metrics: BacktestMetrics;
              score: number;
              timeframe: Strategy["timeframe"];
              validation?: BacktestMetrics;
              validated?: boolean;
              full?: BacktestMetrics;
            }>;
            error?: string;
          }
        | null;

      const best = data?.results?.[0];
      if (!response.ok || !best) {
        setError(data?.error ?? t("No se pudo optimizar el bot."));
        return null;
      }

      return {
        strategy: applyOptimization(
          { ...base, timeframe: best.timeframe },
          best.params,
        ),
        params: best.params,
        metrics: best.full ?? best.metrics,
        score: best.score,
        validation: best.validation,
        validated: best.validated,
      };
    } catch {
      setError(t("Fallo de red al optimizar el bot."));
      return null;
    }
  };

  /** Plantilla del modelo como candidata de respaldo si la IA no da calidad. */
  const easyFallbackStrategy = (base: Strategy): Strategy | null => {
    const model = base.model;
    if (!model) return null;
    const template = modelTemplate(model);
    if (!template) return null;

    return {
      ...cloneStrategy(template),
      model,
      market: base.market,
      symbol: base.symbol,
      timeframe: base.timeframe,
      name: base.name,
      direction: base.direction,
      risk: {
        ...template.risk,
        sizingMode: base.risk.sizingMode,
        riskPerTradePct: base.risk.riskPerTradePct,
        maxLeverage: base.risk.maxLeverage,
      },
    };
  };

  /**
   * Variante específica para oro: reversión a la media con filtro de tendencia.
   * En XAUUSD suele aguantar mejor la validación que un cruce de medias puro.
   */
  const goldReversionStrategy = (base: Strategy): Strategy | null => {
    if (!/XAU/i.test(base.symbol)) return null;
    const template = base.model ? modelTemplate(base.model) : null;
    if (!template) return null;

    return {
      ...cloneStrategy(template),
      model: base.model,
      market: base.market,
      symbol: base.symbol,
      timeframe: base.timeframe,
      name: base.name,
      direction: "both",
      reverseOnOpposite: true,
      indicators: [
        { id: "ema_200", kind: "ema", period: 200, source: "close" },
        { id: "rsi_14", kind: "rsi", period: 14, source: "close" },
      ],
      entry: {
        long: {
          mode: "all",
          conditions: [
            {
              left: { type: "price", field: "close" },
              op: "gt",
              right: { type: "indicator", indicatorId: "ema_200" },
            },
            {
              left: { type: "indicator", indicatorId: "rsi_14" },
              op: "crossAbove",
              right: { type: "constant", value: 30 },
            },
          ],
        },
        short: {
          mode: "all",
          conditions: [
            {
              left: { type: "price", field: "close" },
              op: "lt",
              right: { type: "indicator", indicatorId: "ema_200" },
            },
            {
              left: { type: "indicator", indicatorId: "rsi_14" },
              op: "crossBelow",
              right: { type: "constant", value: 70 },
            },
          ],
        },
      },
      exit: {
        long: {
          mode: "all",
          conditions: [
            {
              left: { type: "indicator", indicatorId: "rsi_14" },
              op: "gt",
              right: { type: "constant", value: 55 },
            },
          ],
        },
        short: {
          mode: "all",
          conditions: [
            {
              left: { type: "indicator", indicatorId: "rsi_14" },
              op: "lt",
              right: { type: "constant", value: 45 },
            },
          ],
        },
      },
      risk: {
        ...template.risk,
        sizingMode: base.risk.sizingMode,
        riskPerTradePct: base.risk.riskPerTradePct,
        maxLeverage: base.risk.maxLeverage,
        stopLossMode: "percent",
        stopLossPct: 2,
        takeProfitMode: "percent",
        takeProfitPct: 1,
        trailingMode: "none",
        maxBarsInTrade: 48,
        breakevenEnabled: false,
      },
      costs: base.costs,
    };
  };

  /**
   * Variante de tendencia con filtro ADX para cualquier activo. Se prueba
   * junto a la estrategia base y la de reversión; el optimizador elige la que
   * mejor combina acierto y beneficio.
   */
  const adxTrendStrategy = (base: Strategy): Strategy => {
    const next = cloneStrategy(base);
    if (!next.indicators.some((indicator) => indicator.id === "adx_14")) {
      next.indicators.push({
        id: "adx_14",
        kind: "adx",
        period: 14,
        source: "close",
      });
    }
    for (const side of ["long", "short"] as const) {
      const group = next.entry[side];
      if (!group) continue;
      const already = group.conditions.some(
        (condition) =>
          "left" in condition &&
          condition.left.type === "indicator" &&
          condition.left.indicatorId === "adx_14",
      );
      if (already) continue;
      group.conditions.push({
        left: { type: "indicator", indicatorId: "adx_14" },
        op: "gte",
        right: { type: "constant", value: 18 },
      });
    }
    return next;
  };

  const optimizeEasyBot = async (
    base: Strategy,
    goal: EasyGoal,
    frequency: EasyFrequency,
  ): Promise<{ strategy: Strategy; notice: string } | null> => {
    const extra = goldReversionStrategy(base) ?? easyFallbackStrategy(base);
    const sources: Strategy[] = [base, adxTrendStrategy(base)];
    if (extra) sources.push(extra);
    // La temporalidad que elige el usuario manda: no se cambia a 15m/1h por
    // muy bien que puntúe en el histórico. Así el backtest, el EA y el
    // despliegue trabajan con la misma vela que se ve en la app.
    const timeframes: Strategy["timeframe"][] = [base.timeframe];

    const candidates: EasyCandidate[] = [];
    for (const source of sources) {
      const found = await optimizeCandidate(source, timeframes, goal);
      if (found) candidates.push(found);
    }

    let best: EasyCandidate | null = null;
    for (const candidate of candidates) {
      if (goal === "profit") {
        if (!best) best = candidate;
        else if (best.validated !== candidate.validated) {
          best = best.validated ? best : candidate;
        } else if (candidate.metrics.netProfitPct > best.metrics.netProfitPct) {
          best = candidate;
        }
      } else {
        best = pickBetterCandidate(
          best,
          candidate,
          goal === "winRate" ? EASY_WIN_RATE_MIN_TRADES : undefined,
        );
      }
    }

    if (!best) {
      return { strategy: base, notice: "" };
    }

    let notice = "";
    if (!isProfitableCandidate(best)) {
      notice = t(
        "Ninguna variante fue rentable en estos datos. Prueba otro activo o temporalidad.",
      );
    } else if (goal === "profit") {
      notice = best.validated
        ? t("Modo beneficio: elegida la mayor rentabilidad validada.")
        : t(
            "Modo beneficio: mejor retorno histórico, pero no validó en datos recientes.",
          );
    } else if (
      !meetsEasyQualityTarget(
        best,
        goal === "winRate" ? EASY_WIN_RATE_MIN_TRADES : undefined,
      )
    ) {
      notice = t(
        goal === "winRate"
          ? "Ninguna variante llegó al 70 % de acierto con al menos 12 operaciones. Te muestro la mejor encontrada; prueba otro activo o temporalidad."
          : "Ninguna variante llegó al 70 % de acierto con al menos 20 operaciones. Te muestro la mejor encontrada; prueba otro activo o temporalidad.",
      );
    } else if (best.validated) {
      notice = t(
        "Validada también con datos recientes que no se usaron para optimizar.",
      );
    }

    if (best.validation) {
      const recent = t("En datos recientes no usados: {win}% de acierto.").replace(
        "{win}",
        best.validation.winRatePct.toFixed(1),
      );
      notice = notice ? `${notice} ${recent}` : recent;
    }

    const finalStrategy = applyEasyFrequency(best.strategy, frequency);
    setStrategy(finalStrategy);
    return { strategy: finalStrategy, notice };
  };

  /**
   * Guarda el bot creado en modo Fácil y abre el despliegue en MT5. El
   * despliegue real/demo lo confirma el usuario en el diálogo.
   */
  const deployEasyBot = async (bot: Strategy) => {
    setError(null);
    try {
      const response = await fetch("/api/strategies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          strategyId: null,
          definition: bot,
          name: bot.name,
          message: t("Creado en modo Fácil"),
        }),
      });
      const data = (await response.json().catch(() => null)) as
        | {
            ok?: boolean;
            versionId?: string;
            version?: number;
            name?: string;
            error?: string;
          }
        | null;

      if (!response.ok || !data?.ok || !data.versionId) {
        setError(
          data?.error ?? t("No se pudo guardar el bot para operar."),
        );
        return;
      }

      setDeployTarget({
        versionId: data.versionId,
        version: data.version ?? 1,
        name: data.name ?? bot.name,
        strategy: { ...bot, name: data.name ?? bot.name },
      });
    } catch {
      setError(t("No se pudo guardar el bot para operar."));
    }
  };

  const openSave = () => {
    setSaveName(strategy.name);
    setSaveError(null);
    setSaveIssues([]);
    setSaveOpen(true);
  };

  const save = async () => {
    setSaving(true);
    setSaveError(null);
    setSaveIssues([]);

    const name = saveName.trim() || strategy.name;
    const definition = { ...strategy, name };

    try {
      const response = await fetch("/api/strategies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          strategyId: saved?.strategyId ?? null,
          definition,
          name,
          message: saveMessage,
        }),
      });

      const stored = (await response.json()) as
        | {
            ok: true;
            strategyId: string;
            versionId: string;
            version: number;
            name: string;
          }
        | { ok: false; error: string; issues?: string[] };

      if (!response.ok || !stored.ok) {
        setSaveError(
          stored.ok === false
            ? stored.error
            : "No se pudo guardar la estrategia.",
        );
        setSaveIssues(stored.ok === false ? (stored.issues ?? []) : []);
        return;
      }

      const nextStrategy = { ...strategy, name: stored.name };
      setStrategy(nextStrategy);
      setSaved({
        strategyId: stored.strategyId,
        versionId: stored.versionId,
        version: stored.version,
        name: stored.name,
      });
      setSavedSnapshot(JSON.stringify(nextStrategy));
      setSaveMessage("");
      setSaveOpen(false);
      setRunRecord("idle");
    } catch {
      setSaveError("Fallo de red al guardar la estrategia.");
    } finally {
      setSaving(false);
    }
  };

  const metrics = result?.metrics;

  const applyAiStrategy = (next: Strategy) => {
    setStrategy(cloneStrategy(next));
    setResult(null);
    setPlan(null);
    setRobustness(null);
    setError(null);
    setIssues([]);
    setRunRecord("idle");
    setSaveMessage("");
  };

  const applyOptimizedStrategy = (next: Strategy) => {
    setStrategy(cloneStrategy(next));
    invalidateRun();
    setSaveMessage("");
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label={t("Modo del laboratorio")}
          className="inline-flex rounded-full border border-line bg-surface p-1"
        >
          <button
            type="button"
            onClick={() => setLabMode("easy")}
            aria-pressed={labMode === "easy"}
            className={`rounded-full px-4 py-1.5 text-[11.5px] font-medium transition ${
              labMode === "easy"
                ? "bg-accent text-paper"
                : "text-muted hover:text-ink"
            }`}
          >
            {t("Fácil")}
          </button>
          <button
            type="button"
            onClick={() => setLabMode("expert")}
            aria-pressed={labMode === "expert"}
            className={`rounded-full px-4 py-1.5 text-[11.5px] font-medium transition ${
              labMode === "expert"
                ? "bg-accent text-paper"
                : "text-muted hover:text-ink"
            }`}
          >
            {t("Experto")}
          </button>
        </div>
        <p className="max-w-xl text-[11px] leading-relaxed text-muted">
          {labMode === "easy"
            ? t(
                "Elige activo y modelo; la IA crea el bot y el backtest lo mide.",
              )
            : t(
                "Editor completo: reglas, indicadores, riesgo y optimización.",
              )}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        {!authenticated && <AnonymousBanner />}

        {labMode === "easy" ? (
          <EasyBotBuilder
            authenticated={authenticated}
            loading={loading}
            onGenerate={generateEasyBot}
            onOptimize={optimizeEasyBot}
            onRun={(next) => void runStrategy(next, EASY_BARS)}
            onDeploy={deployEasyBot}
            onSwitchExpert={() => setLabMode("expert")}
          />
        ) : (
          <aside className="flex flex-col gap-4">
        <section className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface">
          <div className="p-5">
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
                {t("Estrategia")}
              </p>
              {saved && (
                <span
                  className={`font-mono text-[9px] uppercase tracking-[0.14em] ${
                    dirty ? "text-accent-2" : "text-accent"
                  }`}
                >
                  {dirty ? t("sin guardar") : `v${saved.version}`}
                </span>
              )}
            </div>
            <select
              value={strategy.name}
              onChange={(event) => loadPreset(event.target.value)}
              className="field"
            >
              {!strategyPresets.some(
                (preset) => preset.name === strategy.name,
              ) && <option value={strategy.name}>{t(strategy.name)}</option>}
              {strategyPresets.map((preset) => (
                <option key={preset.name} value={preset.name}>
                  {t(preset.name)}
                </option>
              ))}
            </select>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <input
                ref={importRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(event) => void importFile(event.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => importRef.current?.click()}
                className="rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
              >
                {t("Importar JSON")}
              </button>
              <button
                type="button"
                onClick={() => downloadStrategyJson(strategy)}
                className="rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
              >
                {t("Exportar JSON")}
              </button>
            </div>

            <p className="mt-3 text-[12px] leading-[1.7] text-muted">
              {t(strategy.description)}
            </p>
            {authenticated ? (
              <button
                type="button"
                onClick={() => setAiOpen(true)}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-full border border-accent/35 bg-accent/[0.04] px-4 py-2 text-[12px] font-medium text-accent transition hover:border-accent/60 hover:bg-accent/[0.08]"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  className="h-3.5 w-3.5"
                >
                  <path
                    d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                {t("Proponer con IA")}
              </button>
            ) : (
              <Link
                href="/login?next=/lab"
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-[12px] font-medium text-muted transition hover:border-accent/40 hover:text-accent"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  className="h-3.5 w-3.5"
                >
                  <path
                    d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                {t("Entrar para usar la IA")}
              </Link>
            )}
            {saved && (
              <Link
                href={`/strategies/${saved.strategyId}`}
                data-testid="lab-saved-link"
                className="mt-2 inline-block font-mono text-[10px] uppercase tracking-[0.14em] text-accent transition hover:underline"
              >
                {t("ver historial →")}
              </Link>
            )}
          </div>

          <div className="border-t border-line/70 p-5">
            <p className={SECTION_TITLE}>{t("Modelo de bot")}</p>

            <Field label={t("Modelo")} help={HELP.lab.model}>
              <select
                value={activeModel}
                onChange={(event) =>
                  changeModel(event.target.value as TradingModel)
                }
                className="field"
              >
                {TRADING_MODELS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {t(item.label)}
                  </option>
                ))}
              </select>
            </Field>

            <div className="mt-3 rounded-lg border border-line bg-paper/50 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[12px] font-medium text-ink">
                  {t(activeModelInfo.label)}
                </p>
                <span
                  className={`rounded-full border px-2 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.1em] ${
                    activeModelInfo.support === "full"
                      ? "border-up/40 bg-up/10 text-up"
                      : activeModelInfo.support === "approx"
                        ? "border-accent/40 bg-accent/5 text-accent"
                        : "border-down/40 bg-down/10 text-down"
                  }`}
                >
                  {modelSupportLabel}
                </span>
              </div>

              <p className="mt-1 text-[11px] leading-relaxed text-muted">
                {activeModelInfo.tagline}
              </p>

              <div className="mt-2 flex flex-wrap gap-1.5 font-mono text-[8.5px] uppercase tracking-[0.08em] text-muted">
                <span className="rounded-full border border-line bg-surface px-2 py-0.5">
                  {t("Riesgo")}: {modelRiskLabel}
                </span>
                <span className="rounded-full border border-line bg-surface px-2 py-0.5">
                  {t("Temporalidad")}: {activeModelInfo.timeframe}
                </span>
                <span className="rounded-full border border-line bg-surface px-2 py-0.5">
                  {t("Horizonte")}: {activeModelInfo.horizon}
                </span>
              </div>

              <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
                {activeModelInfo.description}
              </p>

              <p
                className={`mt-2 rounded-lg border px-2.5 py-2 text-[10.5px] leading-relaxed ${
                  activeModelInfo.support === "label"
                    ? "border-down/30 bg-down/5 text-down"
                    : "border-line bg-surface text-muted"
                }`}
              >
                {activeModelInfo.note}
              </p>

              {activeModelInfo.support === "label" ? (
                <p className="mt-2 text-[10px] leading-relaxed text-muted/80">
                  {t(
                    "El motor actual no simula este modelo. El backtest usará las reglas que definas.",
                  )}
                </p>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={applyModelDefaults}
                    className="rounded-full border border-line bg-surface px-3 py-1.5 text-[10.5px] text-ink transition hover:border-accent/40 hover:text-accent"
                  >
                    {t("Aplicar ajustes")}
                  </button>
                  <button
                    type="button"
                    onClick={applyModelTemplate}
                    className="rounded-full border border-accent/40 bg-accent/[0.05] px-3 py-1.5 text-[10.5px] text-accent transition hover:bg-accent/10"
                  >
                    {t("Cargar plantilla")}
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="border-t border-line/70 p-5">
            <p className={SECTION_TITLE}>{t("Mercado")}</p>

            <div className="grid grid-cols-2 gap-2">
              <Field label={t("Mercado")} help={HELP.lab.market}>
                <select
                  value={strategy.market}
                  onChange={(event) =>
                    changeMarket(event.target.value as Strategy["market"])
                  }
                  className="field"
                >
                  {MARKETS.map((market) => (
                    <option key={market.value} value={market.value}>
                      {t(market.label)}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label={t("Temporalidad")} help={HELP.lab.timeframe}>
                <select
                  value={strategy.timeframe}
                  onChange={(event) =>
                    changeTimeframe(
                      event.target.value as Strategy["timeframe"],
                    )
                  }
                  className="field"
                >
                  {TIMEFRAMES.map((timeframe) => (
                    <option key={timeframe} value={timeframe}>
                      {timeframe}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <SymbolPicker
              key={strategy.market}
              market={strategy.market}
              value={strategy.symbol}
              onChange={changeSymbol}
            />

            <Field label={t("Dirección")} help={HELP.lab.direction} className="mt-2">
              <select
                value={strategy.direction}
                onChange={(event) =>
                  update(
                    "direction",
                    event.target.value as Strategy["direction"],
                  )
                }
                className="field"
              >
                {DIRECTIONS.map((direction) => (
                  <option key={direction.value} value={direction.value}>
                    {t(direction.label)}
                  </option>
                ))}
              </select>
            </Field>

            <label className="mt-3 flex cursor-pointer items-start gap-2 text-[11px] text-muted">
              <input
                type="checkbox"
                checked={strategy.reverseOnOpposite}
                onChange={(event) =>
                  update("reverseOnOpposite", event.target.checked)
                }
                className="mt-0.5 h-3.5 w-3.5 accent-[#1c4a3a]"
              />
              <span className="flex flex-wrap items-center gap-1.5">
                {t("Revertir en señal contraria")}
                <FieldHelp
                  text={HELP.lab.reverse}
                  label={t("Qué es revertir en señal contraria")}
                />
              </span>
            </label>
          </div>

          <div className="border-t border-line/70 p-5">
            <div className={`${SECTION_TITLE} flex items-center gap-1.5`}>
              <p>{t("Indicadores")}</p>
              <FieldHelp
                text={HELP.lab.indicators}
                label={t("Qué son los indicadores y el periodo")}
              />
            </div>

            {strategy.indicators.length === 0 ? (
              <p className="text-[12px] text-muted">
                {t("Esta estrategia no usa indicadores.")}
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {strategy.indicators.map((indicator) => {
                  const meta = INDICATOR_META[indicator.kind];
                  const fields = editableParamFields(indicator.kind);
                  const params = indicatorParams(indicator);

                  return (
                    <div
                      key={indicator.id}
                      className="rounded-lg border border-line/60 px-2 py-1.5"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          title={`${indicator.id} · ${meta.description}`}
                          className="min-w-0 flex-1 truncate font-mono text-[11px] tracking-wide text-ink/75"
                        >
                          {indicatorLabel(indicator)}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeIndicator(indicator.id)}
                          className="shrink-0 px-0.5 text-[13px] leading-none text-muted/60 transition hover:text-down"
                          aria-label={`Eliminar indicador ${indicator.id}`}
                        >
                          Á—
                        </button>
                      </div>

                      <div className="mt-1 flex flex-wrap items-end gap-1.5">
                        {fields.period ? (
                          <label className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.1em] text-muted/70">
                            P
                            <input
                              type="number"
                              min={1}
                              max={500}
                              value={indicator.period}
                              aria-label={`Periodo de ${indicator.id}`}
                              onChange={(event) =>
                                updateIndicatorPeriod(
                                  indicator.id,
                                  Math.min(
                                    500,
                                    Math.max(1, Number(event.target.value)),
                                  ),
                                )
                              }
                              className="field shrink-0 text-right font-mono"
                              style={{ width: 58 }}
                            />
                          </label>
                        ) : null}

                        {fields.period2 ? (
                          <label className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.1em] text-muted/70">
                            P2
                            <input
                              type="number"
                              min={1}
                              max={500}
                              value={params.period2}
                              aria-label={`Segundo periodo de ${indicator.id}`}
                              onChange={(event) =>
                                updateIndicatorParam(
                                  indicator.id,
                                  "period2",
                                  Math.min(
                                    500,
                                    Math.max(1, Number(event.target.value)),
                                  ),
                                )
                              }
                              className="field shrink-0 text-right font-mono"
                              style={{ width: 58 }}
                            />
                          </label>
                        ) : null}

                        {fields.period3 ? (
                          <label className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.1em] text-muted/70">
                            P3
                            <input
                              type="number"
                              min={1}
                              max={500}
                              value={params.period3}
                              aria-label={`Tercer periodo de ${indicator.id}`}
                              onChange={(event) =>
                                updateIndicatorParam(
                                  indicator.id,
                                  "period3",
                                  Math.min(
                                    500,
                                    Math.max(1, Number(event.target.value)),
                                  ),
                                )
                              }
                              className="field shrink-0 text-right font-mono"
                              style={{ width: 58 }}
                            />
                          </label>
                        ) : null}

                        {fields.multiplier ? (
                          <label className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.1em] text-muted/70">
                            Á—
                            <input
                              type="number"
                              min={0.1}
                              max={100}
                              step={0.1}
                              value={params.multiplier}
                              aria-label={`Multiplicador de ${indicator.id}`}
                              onChange={(event) =>
                                updateIndicatorParam(
                                  indicator.id,
                                  "multiplier",
                                  Math.min(
                                    100,
                                    Math.max(0.1, Number(event.target.value)),
                                  ),
                                )
                              }
                              className="field shrink-0 text-right font-mono"
                              style={{ width: 58 }}
                            />
                          </label>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <input
              type="search"
              value={indicatorQuery}
              onChange={(event) => setIndicatorQuery(event.target.value)}
              placeholder={t("Buscar indicador…")}
              aria-label={t("Buscar indicador")}
              className="field mt-3"
            />

            {indicatorSearch ? (
              <div className="mt-2 max-h-56 overflow-y-auto rounded-lg border border-line bg-surface">
                {indicatorMatches.length === 0 ? (
                  <p className="px-3 py-3 text-[11.5px] text-muted">
                    {t("No hay indicadores que coincidan.")}
                  </p>
                ) : (
                  indicatorMatches.map((meta) => {
                    const category = INDICATOR_CATEGORIES.find(
                      (item) => item.id === meta.category,
                    );
                    return (
                      <button
                        key={meta.kind}
                        type="button"
                        onClick={() => {
                          addIndicator(meta.kind);
                          setIndicatorQuery("");
                        }}
                        className="flex w-full flex-col items-start gap-0.5 border-b border-line/50 px-3 py-2 text-left transition last:border-b-0 hover:bg-surface-2"
                      >
                        <span className="flex w-full items-center justify-between gap-2">
                          <span className="text-[12px] text-ink">
                            {meta.label}
                          </span>
                          <span className="font-mono text-[8.5px] uppercase tracking-[0.08em] text-muted/70">
                            {category ? t(category.label) : meta.category}
                          </span>
                        </span>
                        <span className="text-[10.5px] leading-relaxed text-muted">
                          {meta.description}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            ) : (
              <select
                value=""
                onChange={(event) => {
                  const kind = event.target.value as IndicatorKind;
                  if (kind) addIndicator(kind);
                }}
                className="field mt-2"
                aria-label={t("Añadir indicador")}
              >
                <option value="">{t("+ añadir indicador…")}</option>
                {INDICATOR_CATEGORIES.map((category) => (
                  <optgroup key={category.id} label={t(category.label)}>
                    {Object.values(INDICATOR_META)
                      .filter((meta) => meta.category === category.id)
                      .map((meta) => (
                        <option key={meta.kind} value={meta.kind}>
                          {meta.label}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            )}
          </div>

          <div className="border-t border-line/70 p-5">
            <p className={SECTION_TITLE}>{t("Riesgo y costes")}</p>

            <div className="mb-3 rounded-lg border border-line/70 bg-surface-2/40 p-3">
              <p className="mb-2 font-mono text-[9px] uppercase tracking-[0.16em] text-muted/70">
                {t("Tamaño por operación")}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Field label={t("Modo")} help={HELP.lab.positionSize}>
                  <select
                    className="field"
                    value={strategy.risk.sizingMode ?? "equityPct"}
                    onChange={(event) =>
                      updateRisk(
                        "sizingMode",
                        event.target.value === "riskPct"
                          ? "riskPct"
                          : "equityPct",
                      )
                    }
                  >
                    <option value="equityPct">
                      {t("% fijo del equity")}
                    </option>
                    <option value="riskPct">
                      {t("Riesgo real hasta el stop")}
                    </option>
                  </select>
                </Field>
                {(strategy.risk.sizingMode ?? "equityPct") === "riskPct" ? (
                  <>
                    <Field label={t("Riesgo por operación (%)")}>
                      <NumberInput
                        value={strategy.risk.riskPerTradePct ?? 1}
                        onChange={(value) =>
                          updateRisk("riskPerTradePct", value ?? 1)
                        }
                        step={0.1}
                      />
                    </Field>
                    <Field label={t("Apalancamiento máx.")}>
                      <NumberInput
                        value={strategy.risk.maxLeverage ?? 1}
                        onChange={(value) =>
                          updateRisk("maxLeverage", value ?? 1)
                        }
                        step={0.5}
                      />
                    </Field>
                    <p className="self-end text-[10px] leading-relaxed text-muted/70">
                      {t(
                        "El tamaño se calcula con la distancia al stop; el % fijo queda como respaldo si no hay stop.",
                      )}
                    </p>
                  </>
                ) : null}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Field label={t("Tamaño (%)")} help={HELP.lab.positionSize}>
                <NumberInput
                  value={strategy.risk.positionSizePct}
                  onChange={(value) => updateRisk("positionSizePct", value ?? 100)}
                />
              </Field>
              <Field label={t("Velas máx.")} help={HELP.lab.maxBars}>
                <NumberInput
                  value={strategy.risk.maxBarsInTrade}
                  onChange={(value) => updateRisk("maxBarsInTrade", value)}
                  nullable
                  integer
                />
              </Field>
            </div>

            <div className="mt-4 rounded-lg border border-line/70 bg-surface-2/40 p-3">
              <p className="mb-2 font-mono text-[9px] uppercase tracking-[0.16em] text-muted/70">
                {t("Stop loss")}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Field label={t("Patrón")} help={HELP.lab.stopMode}>
                  <select
                    className="field"
                    value={strategy.risk.stopLossMode}
                    onChange={(event) =>
                      updateRisk(
                        "stopLossMode",
                        event.target.value as Strategy["risk"]["stopLossMode"],
                      )
                    }
                  >
                    <option value="percent">{t("Porcentaje")}</option>
                    <option value="atr">{t("ATR (volatilidad)")}</option>
                    <option value="swing">{t("Swing (mínimo/máximo)")}</option>
                    <option value="none">{t("Sin stop")}</option>
                  </select>
                </Field>

                {strategy.risk.stopLossMode === "percent" ? (
                  <Field label={t("Stop (%)")} help={HELP.lab.stopLoss}>
                    <NumberInput
                      value={strategy.risk.stopLossPct}
                      onChange={(value) => updateRisk("stopLossPct", value)}
                      nullable
                    />
                  </Field>
                ) : null}

                {strategy.risk.stopLossMode === "atr" ? (
                  <>
                    <Field label={t("ATR (velas)")} help={HELP.lab.stopAtr}>
                      <NumberInput
                        value={strategy.risk.stopLossAtrPeriod}
                        onChange={(value) =>
                          updateRisk("stopLossAtrPeriod", value ?? 14)
                        }
                        integer
                      />
                    </Field>
                    <Field label={t("Múltiplo ATR")} help={HELP.lab.stopAtr}>
                      <NumberInput
                        value={strategy.risk.stopLossAtrMultiple}
                        onChange={(value) =>
                          updateRisk("stopLossAtrMultiple", value ?? 2)
                        }
                      />
                    </Field>
                  </>
                ) : null}

                {strategy.risk.stopLossMode === "swing" ? (
                  <>
                    <Field label={t("Velas del swing")} help={HELP.lab.stopSwing}>
                      <NumberInput
                        value={strategy.risk.stopLossLookback}
                        onChange={(value) =>
                          updateRisk("stopLossLookback", value ?? 10)
                        }
                        integer
                      />
                    </Field>
                    <Field label={t("Margen (%)")} help={HELP.lab.stopSwing}>
                      <NumberInput
                        value={strategy.risk.stopLossBufferPct}
                        onChange={(value) =>
                          updateRisk("stopLossBufferPct", value ?? 0)
                        }
                        step={0.01}
                      />
                    </Field>
                  </>
                ) : null}
              </div>
            </div>

            <div className="mt-3 rounded-lg border border-line/70 bg-surface-2/40 p-3">
              <p className="mb-2 font-mono text-[9px] uppercase tracking-[0.16em] text-muted/70">
                {t("Take profit")}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Field label={t("Patrón")} help={HELP.lab.takeMode}>
                  <select
                    className="field"
                    value={strategy.risk.takeProfitMode}
                    onChange={(event) =>
                      updateRisk(
                        "takeProfitMode",
                        event.target.value as Strategy["risk"]["takeProfitMode"],
                      )
                    }
                  >
                    <option value="percent">{t("Porcentaje")}</option>
                    <option value="atr">{t("ATR (volatilidad)")}</option>
                    <option value="swing">{t("Swing (máximo/mínimo)")}</option>
                    <option value="none">{t("Sin objetivo")}</option>
                  </select>
                </Field>

                {strategy.risk.takeProfitMode === "percent" ? (
                  <Field label={t("Objetivo (%)")} help={HELP.lab.takeProfit}>
                    <NumberInput
                      value={strategy.risk.takeProfitPct}
                      onChange={(value) => updateRisk("takeProfitPct", value)}
                      nullable
                    />
                  </Field>
                ) : null}

                {strategy.risk.takeProfitMode === "atr" ? (
                  <>
                    <Field label={t("ATR (velas)")} help={HELP.lab.takeAtr}>
                      <NumberInput
                        value={strategy.risk.takeProfitAtrPeriod}
                        onChange={(value) =>
                          updateRisk("takeProfitAtrPeriod", value ?? 14)
                        }
                        integer
                      />
                    </Field>
                    <Field label={t("Múltiplo ATR")} help={HELP.lab.takeAtr}>
                      <NumberInput
                        value={strategy.risk.takeProfitAtrMultiple}
                        onChange={(value) =>
                          updateRisk("takeProfitAtrMultiple", value ?? 3)
                        }
                      />
                    </Field>
                  </>
                ) : null}

                {strategy.risk.takeProfitMode === "swing" ? (
                  <>
                    <Field label={t("Velas del swing")} help={HELP.lab.takeSwing}>
                      <NumberInput
                        value={strategy.risk.takeProfitLookback}
                        onChange={(value) =>
                          updateRisk("takeProfitLookback", value ?? 10)
                        }
                        integer
                      />
                    </Field>
                    <Field label={t("Margen (%)")} help={HELP.lab.takeSwing}>
                      <NumberInput
                        value={strategy.risk.takeProfitBufferPct}
                        onChange={(value) =>
                          updateRisk("takeProfitBufferPct", value ?? 0)
                        }
                        step={0.01}
                      />
                    </Field>
                  </>
                ) : null}
              </div>
            </div>

            <div className="mt-3 rounded-lg border border-line/70 bg-surface-2/40 p-3">
              <p className="mb-2 font-mono text-[9px] uppercase tracking-[0.16em] text-muted/70">
                {t("Trailing stop y breakeven")}
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Field label={t("Modo")} help={HELP.lab.trailingMode}>
                  <select
                    className="field"
                    value={strategy.risk.trailingMode}
                    onChange={(event) =>
                      updateRisk(
                        "trailingMode",
                        event.target.value as Strategy["risk"]["trailingMode"],
                      )
                    }
                  >
                    <option value="none">{t("Sin trailing")}</option>
                    <option value="percent">{t("Porcentaje")}</option>
                    <option value="atr">{t("ATR (volatilidad)")}</option>
                  </select>
                </Field>
                <Field label={t("Activar tras (%)")} help={HELP.lab.trailingActivation}>
                  <NumberInput
                    value={strategy.risk.trailingActivationPct}
                    onChange={(value) =>
                      updateRisk("trailingActivationPct", value ?? 0)
                    }
                    step={0.1}
                  />
                </Field>

                {strategy.risk.trailingMode === "percent" ? (
                  <Field label={t("Distancia (%)")} help={HELP.lab.trailingMode}>
                    <NumberInput
                      value={strategy.risk.trailingPct}
                      onChange={(value) => updateRisk("trailingPct", value ?? 1)}
                      step={0.1}
                    />
                  </Field>
                ) : null}

                {strategy.risk.trailingMode === "atr" ? (
                  <>
                    <Field label={t("ATR (velas)")} help={HELP.lab.trailingMode}>
                      <NumberInput
                        value={strategy.risk.trailingAtrPeriod}
                        onChange={(value) =>
                          updateRisk("trailingAtrPeriod", value ?? 14)
                        }
                        integer
                      />
                    </Field>
                    <Field label={t("Múltiplo ATR")} help={HELP.lab.trailingMode}>
                      <NumberInput
                        value={strategy.risk.trailingAtrMultiple}
                        onChange={(value) =>
                          updateRisk("trailingAtrMultiple", value ?? 1.5)
                        }
                        step={0.1}
                      />
                    </Field>
                  </>
                ) : null}

                <label className="field flex min-h-[34px] cursor-pointer items-center gap-2 sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={strategy.risk.breakevenEnabled}
                    onChange={(event) =>
                      updateRisk("breakevenEnabled", event.target.checked)
                    }
                    className="h-3.5 w-3.5 shrink-0 accent-[#1c4a3a]"
                  />
                  <span className="flex items-center gap-1.5 text-[12px] leading-snug text-ink/85">
                    {t("Mover el stop a la entrada (breakeven)")}
                    <FieldHelp
                      text={HELP.lab.breakeven}
                      label={t("Qué es el breakeven")}
                    />
                  </span>
                </label>

                {strategy.risk.breakevenEnabled ? (
                  <>
                    <Field label={t("Activar tras (%)")} help={HELP.lab.breakeven}>
                      <NumberInput
                        value={strategy.risk.breakevenTriggerPct}
                        onChange={(value) =>
                          updateRisk("breakevenTriggerPct", value ?? 1)
                        }
                        step={0.1}
                      />
                    </Field>
                    <Field label={t("Margen (%)")} help={HELP.lab.breakeven}>
                      <NumberInput
                        value={strategy.risk.breakevenOffsetPct}
                        onChange={(value) =>
                          updateRisk("breakevenOffsetPct", value ?? 0)
                        }
                        step={0.01}
                      />
                    </Field>
                  </>
                ) : null}

                <label className="field flex min-h-[34px] cursor-pointer items-center gap-2 sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={
                      (strategy.risk.trailingTakeProfitMode ?? "none") !== "none"
                    }
                    onChange={(event) =>
                      updateRisk(
                        "trailingTakeProfitMode",
                        event.target.checked ? "percent" : "none",
                      )
                    }
                    className="h-3.5 w-3.5 shrink-0 accent-[#1c4a3a]"
                  />
                  <span className="flex items-center gap-1.5 text-[12px] leading-snug text-ink/85">
                    {t("Arrastrar el objetivo (trailing take profit)")}
                    <FieldHelp
                      text={t("Cuando la operación va a favor, el objetivo se aleja del precio para capturar más beneficio. Solo se mueve a favor, nunca se acerca.")}
                      label={t("Qué es el trailing take profit")}
                    />
                  </span>
                </label>

                {(strategy.risk.trailingTakeProfitMode ?? "none") !== "none" ? (
                  <>
                    <Field label={t("Modo objetivo")} help={HELP.lab.trailingMode}>
                      <select
                        className="field"
                        value={strategy.risk.trailingTakeProfitMode ?? "percent"}
                        onChange={(event) =>
                          updateRisk(
                            "trailingTakeProfitMode",
                            event.target.value as Strategy["risk"]["trailingTakeProfitMode"],
                          )
                        }
                      >
                        <option value="percent">{t("Porcentaje")}</option>
                        <option value="atr">{t("ATR (volatilidad)")}</option>
                      </select>
                    </Field>
                    <Field
                      label={t("Activar tras (%)")}
                      help={HELP.lab.trailingActivation}
                    >
                      <NumberInput
                        value={
                          strategy.risk.trailingTakeProfitActivationPct ?? 0
                        }
                        onChange={(value) =>
                          updateRisk(
                            "trailingTakeProfitActivationPct",
                            value ?? 0,
                          )
                        }
                        step={0.1}
                      />
                    </Field>

                    {(strategy.risk.trailingTakeProfitMode ?? "percent") ===
                    "percent" ? (
                      <Field
                        label={t("Distancia (%)")}
                        help={HELP.lab.trailingMode}
                      >
                        <NumberInput
                          value={strategy.risk.trailingTakeProfitPct ?? 2}
                          onChange={(value) =>
                            updateRisk(
                              "trailingTakeProfitPct",
                              value ?? 2,
                            )
                          }
                          step={0.1}
                        />
                      </Field>
                    ) : null}

                    {(strategy.risk.trailingTakeProfitMode ?? "percent") ===
                    "atr" ? (
                      <>
                        <Field
                          label={t("ATR (velas)")}
                          help={HELP.lab.trailingMode}
                        >
                          <NumberInput
                            value={
                              strategy.risk.trailingTakeProfitAtrPeriod ?? 14
                            }
                            onChange={(value) =>
                              updateRisk(
                                "trailingTakeProfitAtrPeriod",
                                value ?? 14,
                              )
                            }
                            integer
                          />
                        </Field>
                        <Field
                          label={t("Múltiplo ATR")}
                          help={HELP.lab.trailingMode}
                        >
                          <NumberInput
                            value={
                              strategy.risk.trailingTakeProfitAtrMultiple ?? 3
                            }
                            onChange={(value) =>
                              updateRisk(
                                "trailingTakeProfitAtrMultiple",
                                value ?? 3,
                              )
                            }
                            step={0.1}
                          />
                        </Field>
                      </>
                    ) : null}
                  </>
                ) : null}
              </div>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2">
              <Field label={t("Spread %")} help={HELP.lab.spread}>
                <NumberInput
                  value={strategy.costs.spreadPct}
                  onChange={(value) => updateCost("spreadPct", value ?? 0)}
                  step={0.001}
                />
              </Field>
              <Field label={t("Comisión %")} help={HELP.lab.commission}>
                <NumberInput
                  value={strategy.costs.commissionPct}
                  onChange={(value) => updateCost("commissionPct", value ?? 0)}
                  step={0.001}
                />
              </Field>
              <Field label={t("Slippage %")} help={HELP.lab.slippage}>
                <NumberInput
                  value={strategy.costs.slippagePct}
                  onChange={(value) => updateCost("slippagePct", value ?? 0)}
                  step={0.001}
                />
              </Field>
            </div>

            <div className="mt-3 rounded-lg border border-line/70 bg-surface-2/40 p-3">
              <p className="mb-2 font-mono text-[9px] uppercase tracking-[0.16em] text-muted/70">
                {t("Swap / funding y spread por sesión")}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Field label={t("Swap largo %/día")}>
                  <NumberInput
                    value={strategy.costs.swapLongPctPerDay ?? 0}
                    onChange={(value) =>
                      updateCost("swapLongPctPerDay", value ?? 0)
                    }
                    step={0.001}
                  />
                </Field>
                <Field label={t("Swap corto %/día")}>
                  <NumberInput
                    value={strategy.costs.swapShortPctPerDay ?? 0}
                    onChange={(value) =>
                      updateCost("swapShortPctPerDay", value ?? 0)
                    }
                    step={0.001}
                  />
                </Field>
              </div>
              <p className="mt-1 text-[10px] leading-relaxed text-muted/70">
                {t(
                  "Negativo = abono. Se prorratea por el tiempo que la posición está abierta.",
                )}
              </p>

              <p className="mt-3 font-mono text-[9px] uppercase tracking-[0.14em] text-muted/60">
                {t("Multiplicador del spread por sesión")}
              </p>
              <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {(
                  [
                    ["asia", "Asia"],
                    ["london", "Londres"],
                    ["overlap", "Solapamiento"],
                    ["newYork", "Nueva York"],
                    ["offHours", "Fuera"],
                  ] as Array<[Session, string]>
                ).map(([session, label]) => (
                  <Field key={session} label={t(label)}>
                    <NumberInput
                      value={
                        strategy.costs.spreadBySession?.[session] ?? 1
                      }
                      onChange={(value) =>
                        updateSessionSpread(session, value ?? 1)
                      }
                      step={0.05}
                    />
                  </Field>
                ))}
              </div>
            </div>

            <div className="mt-3 rounded-lg border border-line/70 bg-surface-2/40 p-3">
              <p className="mb-2 font-mono text-[9px] uppercase tracking-[0.16em] text-muted/70">
                {t("Filtro de horario para abrir")}
              </p>
              <label className="flex items-start gap-2 text-[12px] leading-relaxed text-muted">
                <input
                  type="checkbox"
                  checked={strategy.timeFilter?.enabled ?? false}
                  onChange={(event) =>
                    updateTimeFilter("enabled", event.target.checked)
                  }
                  className="mt-0.5"
                />
                {t("Solo abrir dentro de la ventana y los días marcados")}
              </label>

              {(strategy.timeFilter?.enabled ?? false) && (
                <>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <Field label={t("Hora inicio UTC")}>
                      <NumberInput
                        value={strategy.timeFilter?.startHourUtc ?? 0}
                        onChange={(value) =>
                          updateTimeFilter("startHourUtc", value ?? 0)
                        }
                        integer
                      />
                    </Field>
                    <Field label={t("Hora fin UTC")}>
                      <NumberInput
                        value={strategy.timeFilter?.endHourUtc ?? 23}
                        onChange={(value) =>
                          updateTimeFilter("endHourUtc", value ?? 23)
                        }
                        integer
                      />
                    </Field>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {[1, 2, 3, 4, 5, 6, 7].map((day) => {
                      const days = strategy.timeFilter?.days ?? [1, 2, 3, 4, 5];
                      const active = days.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() =>
                            updateTimeFilter(
                              "days",
                              active
                                ? days.filter((item) => item !== day)
                                : [...days, day].sort((a, b) => a - b),
                            )
                          }
                          className={`rounded-full border px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.1em] transition ${
                            active
                              ? "border-accent/40 bg-accent/10 text-accent"
                              : "border-line text-muted hover:text-ink"
                          }`}
                        >
                          {["lun", "mar", "mié", "jue", "vie", "sáb", "dom"][day - 1]}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-2 text-[10px] text-muted/60">
                    {t("Sesiones (vacío = cualquiera)")}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {(
                      [
                        ["asia", "Asia"],
                        ["london", "Londres"],
                        ["overlap", "Solapamiento"],
                        ["newYork", "Nueva York"],
                        ["offHours", "Fuera"],
                      ] as Array<[Session, string]>
                    ).map(([session, label]) => {
                      const sessions = strategy.timeFilter?.sessions ?? [];
                      const active = sessions.includes(session);
                      return (
                        <button
                          key={session}
                          type="button"
                          onClick={() =>
                            updateTimeFilter(
                              "sessions",
                              active
                                ? sessions.filter((item) => item !== session)
                                : [...sessions, session],
                            )
                          }
                          className={`rounded-full border px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.1em] transition ${
                            active
                              ? "border-accent/40 bg-accent/10 text-accent"
                              : "border-line text-muted hover:text-ink"
                          }`}
                        >
                          {t(label)}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="border-t border-line/70 bg-surface-2/60 p-5">
            <div className="mb-2 flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-muted/80">
              <p>{t("Datos")}</p>
              <FieldHelp
                text={`${HELP.lab.dataReal} ${HELP.lab.dataSynthetic}`}
                label={t("Qué son los datos reales y sintéticos")}
              />
            </div>
            <div className="mb-4 flex overflow-hidden rounded-full border border-line">
              {(["real", "synthetic"] as const).map((source) => (
                <button
                  key={source}
                  type="button"
                  onClick={() => setDataSource(source)}
                  className={`flex-1 px-3 py-1.5 text-[11px] transition ${
                    dataSource === source
                      ? "bg-accent text-paper"
                      : "bg-surface text-muted hover:text-ink"
                  }`}
                >
                  {source === "real" ? t("Reales") : t("Sintéticos")}
                </button>
              ))}
            </div>

            <Field label={t("Velas de la muestra")} help={HELP.lab.bars}>
              <select
                value={bars}
                onChange={(event) => setBars(Number(event.target.value))}
                className="field"
              >
                {BAR_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option.toLocaleString("es-ES")} {t("velas")}
                  </option>
                ))}
              </select>
            </Field>

            <div className="mt-3">
              <Field
                label={t("Pruebas realizadas")}
                help={t(
                  "Número de configuraciones que has probado. Se usa para deflactar el Sharpe y no autoengañarte.",
                )}
              >
                <NumberInput
                  value={trials}
                  onChange={(value) =>
                    setTrials(Math.min(10_000, Math.max(1, Math.trunc(value ?? 1))))
                  }
                  integer
                />
              </Field>
            </div>

            <button
              type="button"
              onClick={run}
              data-testid="lab-run"
              disabled={loading || retry.active}
              className="mt-4 w-full rounded-full bg-accent px-4 py-2.5 text-[13px] font-medium text-paper transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {retry.active
                ? `${t("Espera")} ${retry.remaining} s`
                : loading
                  ? t("Ejecutando…")
                  : t("Ejecutar backtest")}
            </button>

            <p className="mt-3 text-[11px] leading-[1.7] text-muted">
              {t("Con «Reales» se usan velas de Binance, Coinbase o Kraken para cripto y Yahoo Finance para forex. Si fallan, el aviso del resultado lo indica.")}
            </p>
          </div>

          <div className="border-t border-line/70 p-5">
            <p className="mb-2 text-[10px] uppercase tracking-[0.14em] text-muted/80">
              {t("Guardar")}
            </p>

            {!authenticated ? (
              <>
                <p className="text-[11px] leading-[1.7] text-muted">
                  {t("Inicia sesión para guardar versiones y conservar el historial. El backtest y los análisis funcionan sin cuenta.")}
                </p>
                <Link
                  href="/login?next=/lab"
                  className="mt-3 block w-full rounded-full bg-accent px-4 py-2 text-center text-[12px] font-medium text-paper transition hover:bg-accent/90"
                >
                  {t("Entrar para guardar")}
                </Link>
              </>
            ) : saved ? (
              <>
                <p className="text-[11px] leading-[1.7] text-muted">
                  {t("Guardada como")}{" "}
                  <span className="font-mono text-ink/80">
                    {t("v")}{saved.version}
                  </span>
                  {t(". Los backtests de esta versión se registran solos.")}
                </p>
                <button
                  type="button"
                  onClick={openSave}
                  className="mt-3 w-full rounded-full border border-line bg-surface px-4 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
                >
                  {t("Guardar nueva versión")}
                </button>
              </>
            ) : (
              <>
                <p className="text-[11px] leading-[1.7] text-muted">
                  {t("Sin guardar no hay historial: el resultado se pierde al recargar.")}
                </p>
                <button
                  type="button"
                  onClick={openSave}
                  data-testid="lab-save-open"
                  className="mt-3 w-full rounded-full border border-line bg-surface px-4 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
                >
                  {t("Guardar estrategia")}
                </button>
              </>
            )}

            {saveOpen && (
              <div className="mt-3 rounded-lg border border-line bg-surface-2/70 p-3">
                <label className="block text-[10px] uppercase tracking-[0.14em] text-muted">
                  <span className="mb-1.5 flex items-center gap-1.5">
                    {t("Nombre")}
                    <FieldHelp
                      text={HELP.lab.saveName}
                      label={t("Qué es el nombre de la estrategia")}
                    />
                  </span>
                  <input
                    value={saveName}
                    onChange={(event) => setSaveName(event.target.value)}
                    className="field mt-1.5"
                    maxLength={120}
                    data-testid="lab-save-name"
                  />
                </label>
                <label className="mt-2.5 block text-[10px] uppercase tracking-[0.14em] text-muted">
                  <span className="mb-1.5 flex items-center gap-1.5">
                    {t("Nota de la versión")}
                    <FieldHelp
                      text={HELP.lab.saveNote}
                      label={t("Qué es la nota de la versión")}
                    />
                  </span>
                  <textarea
                    value={saveMessage}
                    onChange={(event) => setSaveMessage(event.target.value)}
                    rows={2}
                    maxLength={500}
                    placeholder={t("Qué cambiaste y por qué")}
                    className="field mt-1.5 resize-none text-[12px]"
                  />
                </label>

                {saveError && (
                  <div className="mt-2.5 text-[11px] text-down">
                    <p>{saveError}</p>
                    {saveIssues.length > 0 && (
                      <ul className="mt-1 list-disc space-y-0.5 pl-4">
                        {saveIssues.map((issue) => (
                          <li key={issue}>{issue}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={save}
                    disabled={saving}
                    data-testid="lab-save-submit"
                    className="flex-1 rounded-full bg-accent px-3 py-1.5 text-[11px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-50"
                  >
                    {saving
                      ? t("Guardando…")
                      : saved
                        ? `${t("Guardar")} v${saved.version + 1}`
                        : t("Guardar")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSaveOpen(false)}
                    disabled={saving}
                    className="rounded-full border border-line px-3 py-1.5 text-[11px] text-muted transition hover:text-ink"
                  >
                    {t("Cancelar")}
                  </button>
                </div>
              </div>
            )}

            <div className="mt-4 border-t border-line/70 pt-4">
              <p className="text-[10px] uppercase tracking-[0.14em] text-muted/80">
                {t("Exportar")}
              </p>
              <button
                type="button"
                onClick={() => setExportOpen(true)}
                className="mt-2 w-full rounded-full border border-line bg-surface px-4 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
              >
                {t("Exportar a MQL5")}
              </button>
              <p className="mt-2 text-[10px] leading-relaxed text-muted/70">
                {t("Genera un expert advisor desde esta definición.")}
              </p>
            </div>
          </div>
        </section>
      </aside>
        )}

      {/* Panel de resultados */}
      <div className="flex min-w-0 flex-col gap-4">
        {error && (
          <div className="rounded-xl border border-down/30 bg-down/[0.05] p-4 text-[13px] text-down">
            <p className="font-medium">{error}</p>
            {issues.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-[12px] text-down/85">
                {issues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            )}
            <RetryNotice remaining={retry.remaining} />
          </div>
        )}

        {metrics && result ? (
          <>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] ${
                  result.dataSource === "real"
                    ? "border-accent/30 bg-accent/[0.06] text-accent"
                    : "border-accent-2/30 bg-accent-2/[0.06] text-accent-2"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    result.dataSource === "real" ? "bg-accent" : "bg-accent-2"
                  }`}
                />
                {result.dataSource === "real"
                  ? `${t("datos reales")} · ${result.provider}`
                  : t("datos sintéticos")}
              </span>
              {runRecord !== "idle" && (
                <span
                  data-testid="lab-run-record"
                  className={`font-mono text-[10px] uppercase tracking-[0.14em] ${
                    runRecord === "error"
                      ? "text-down"
                      : runRecord === "saved"
                        ? "text-up"
                        : "text-muted"
                  }`}
                >
                  {runRecord === "saving"
                    ? t("registrando…")
                    : runRecord === "saved"
                      ? t("ejecución registrada")
                      : t("no registrada")}
                </span>
              )}
              <span className="font-mono text-[10px] text-muted">
                {displaySymbol(result.symbol)} · {result.timeframe} ·{" "}
                {result.barsUsed.toLocaleString("es-ES")} {t("velas")}
              </span>
            </div>

            {result.warnings.length > 0 && (
              <ul className="rounded-lg border border-accent-2/30 bg-accent-2/[0.05] px-4 py-3 text-[11px] leading-relaxed text-accent-2">
                {result.warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            )}

            <section className="card-shadow-sm grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line/70 sm:grid-cols-4">
              <Metric
                label={t("Retorno neto")}
                value={formatPct(metrics.netProfitPct)}
                tone={metrics.netProfitPct >= 0 ? "up" : "down"}
              />
              <Metric
                label={t("Drawdown máx.")}
                value={`${formatNumber(metrics.maxDrawdownPct)}%`}
                tone="down"
              />
              <Metric
                label={t("Win rate")}
                value={
                  metrics.totalTrades >= 20
                    ? `${formatNumber(metrics.winRatePct, 1)}%`
                    : t("muestra pequeña")
                }
                hint={`${metrics.wins}/${metrics.totalTrades}`}
              />
              <Metric
                label={t("Profit factor")}
                value={
                  metrics.profitFactor === null
                    ? "—"
                    : formatNumber(metrics.profitFactor)
                }
              />
              <Metric
                label={t("Sharpe")}
                value={
                  metrics.sharpe === null
                    ? "—"
                    : formatNumber(metrics.sharpe)
                }
              />
              <Metric
                label={t("Expectativa")}
                value={formatPct(metrics.expectancyPct)}
                tone={metrics.expectancyPct >= 0 ? "up" : "down"}
              />
              <Metric
                label={t("Exposición")}
                value={`${formatNumber(metrics.exposurePct, 1)}%`}
              />
              <Metric
                label={t("Costes")}
                value={formatNumber(metrics.totalCosts)}
                hint={t("unidades")}
              />
              <Metric
                label={t("Buy & hold")}
                value={
                  metrics.benchmark
                    ? formatPct(metrics.benchmark.returnPct)
                    : "—"
                }
                tone={
                  metrics.benchmark && metrics.benchmark.returnPct >= 0
                    ? "up"
                    : "down"
                }
              />
              <Metric
                label={t("Diferencia")}
                value={
                  metrics.benchmark
                    ? formatPct(metrics.netProfitPct - metrics.benchmark.returnPct)
                    : "—"
                }
                tone={
                  !metrics.benchmark ||
                  metrics.netProfitPct - metrics.benchmark.returnPct >= 0
                    ? "up"
                    : "down"
                }
              />
            </section>

            <ExplainResult result={result} />

            <ResultChart
              candles={result.candles}
              trades={result.trades}
              equityCurve={result.equityCurve}
              benchmarkCurve={result.benchmarkEquityCurve}
              initialEquity={result.initialEquity}
              symbol={result.symbol}
              timeframe={result.timeframe}
              plan={plan}
            />

            <RigorPanel
              statistics={metrics.statistics}
              benchmark={metrics.benchmark}
              strategyReturnPct={metrics.netProfitPct}
              samples={metrics.barsInTest}
              trials={trials}
              onTrialsChange={setTrials}
            />

            <AiOperatorPanel
              key={`${result.symbol}-${result.timeframe}-${result.barsUsed}-${result.finishedAt}`}
              strategy={strategy}
              dataSource={result.dataSource}
              metrics={metrics}
              plan={plan}
              onPlan={setPlan}
              versionId={saved?.versionId ?? null}
            />

            <RobustnessPanel state={robustness} />

            <section className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface">
              <header className="flex items-center justify-between border-b border-line/70 px-5 py-3.5">
                <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
                  {t("Operaciones recientes")}
                </h3>
                <span className="font-mono text-[10px] tracking-wide text-muted">
                  {metrics.totalTrades} {t("en total")}
                </span>
              </header>

              <div className="max-h-72 overflow-auto">
                <table className="w-full text-left text-[12px]">
                  <thead className="sticky top-0 bg-surface-2 text-muted">
                    <tr>
                      <th className="px-5 py-2.5 font-normal">#</th>
                      <th className="px-5 py-2.5 font-normal">{t("Lado")}</th>
                      <th className="px-5 py-2.5 font-normal">{t("Entrada")}</th>
                      <th className="px-5 py-2.5 font-normal">{t("Salida")}</th>
                      <th className="px-5 py-2.5 font-normal">{t("Barras")}</th>
                      <th className="px-5 py-2.5 font-normal">{t("Motivo")}</th>
                      <th className="px-5 py-2.5 text-right font-normal">{t("PnL")}</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono">
                    {result.trades.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-5 py-8 text-center text-muted"
                        >
                          {t("La estrategia no generó operaciones en esta muestra.")}
                        </td>
                      </tr>
                    ) : (
                      result.trades
                        .slice(-40)
                        .reverse()
                        .map((trade, index) => (
                          <tr
                            key={`${trade.entryIndex}-${trade.exitIndex}-${index}`}
                            className="border-t border-line/60"
                          >
                            <td className="px-5 py-2 text-muted/70">
                              {result.trades.length - index}
                            </td>
                            <td
                              className={
                                trade.side === "long" ? "text-up" : "text-down"
                              }
                            >
                              {trade.side === "long" ? "largo" : "corto"}
                            </td>
                            <td className="px-5 py-2 text-ink/80">
                              {formatNumber(
                                trade.entryPrice,
                                trade.entryPrice >= 1000 ? 2 : 4,
                              )}
                            </td>
                            <td className="px-5 py-2 text-ink/80">
                              {formatNumber(
                                trade.exitPrice,
                                trade.exitPrice >= 1000 ? 2 : 4,
                              )}
                            </td>
                            <td className="px-5 py-2 text-muted">
                              {trade.bars}
                            </td>
                            <td className="px-5 py-2 text-muted">
                              {trade.exitReason}
                            </td>
                            <td
                              className={`px-5 py-2 text-right ${
                                trade.pnl >= 0 ? "text-up" : "text-down"
                              }`}
                            >
                              {trade.pnl >= 0 ? "+" : ""}
                              {formatNumber(trade.pnl)}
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
          <section className="card-shadow-sm flex min-h-[460px] flex-col items-center justify-center rounded-xl border border-dashed border-line bg-surface p-10 text-center">
            <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-accent-2">
              {t("laboratorio")}
            </p>
            <h2 className="mt-4 font-display text-[34px] leading-none text-ink">
              {labMode === "easy"
                ? t("Tu bot aparecerá aquí")
                : t("Ajusta y ejecuta")}
            </h2>
            <p className="mt-4 max-w-sm text-[13px] leading-[1.75] text-muted">
              {labMode === "easy"
                ? t(
                    "Elige activo y modelo. La IA creará la estrategia y verás el retorno, el drawdown y las operaciones del backtest.",
                  )
                : t(
                    "El motor evaluará cada vela con las condiciones de la izquierda y devolverá métricas, curva de equity y operaciones.",
                  )}
            </p>
          </section>
        )}

        {labMode === "expert" ? (
          <>
            <OptimizePanel
              strategy={strategy}
              bars={bars}
              dataSource={dataSource}
              onApply={applyOptimizedStrategy}
            />

            <section className="card-shadow-sm rounded-xl border border-line bg-surface p-5">
              <div className="mb-4">
                <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
                  <h3>{t("Constructor de reglas")}</h3>
                  <FieldHelp
                    text={HELP.lab.conditions}
                    label={t("Cómo se leen las condiciones")}
                  />
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
                  {t("Combina condiciones con Y / O. Las salidas son opcionales: si no defines ninguna, la posición se cierra por stop, objetivo o tiempo.")}
                </p>
              </div>

              <div className="grid gap-3">
                <ConditionEditor
                  title={t("Entrada en largo")}
                  hint={t("cuándo abrir")}
                  group={strategy.entry.long}
                  indicators={strategy.indicators}
                  timeframe={strategy.timeframe}
                  onChange={(group) => setGroup("entry", "long", group)}
                />
                <ConditionEditor
                  title={t("Entrada en corto")}
                  hint={t("cuándo abrir")}
                  group={strategy.entry.short}
                  indicators={strategy.indicators}
                  timeframe={strategy.timeframe}
                  onChange={(group) => setGroup("entry", "short", group)}
                />
                <ConditionEditor
                  title={t("Salida en largo")}
                  hint={t("cuándo cerrar")}
                  group={strategy.exit.long}
                  indicators={strategy.indicators}
                  timeframe={strategy.timeframe}
                  onChange={(group) => setGroup("exit", "long", group)}
                />
                <ConditionEditor
                  title={t("Salida en corto")}
                  hint={t("cuándo cerrar")}
                  group={strategy.exit.short}
                  indicators={strategy.indicators}
                  timeframe={strategy.timeframe}
                  onChange={(group) => setGroup("exit", "short", group)}
                />
              </div>
            </section>
          </>
        ) : null}
      </div>

      <ImportStrategyErrorDialog
        problem={importProblem}
        onClose={() => setImportProblem(null)}
      />

      <AiStrategyDialog
        open={aiOpen}
        currentStrategy={strategy}
        onClose={() => setAiOpen(false)}
        onApply={applyAiStrategy}
      />

      <ExportMql5Dialog
        open={exportOpen}
        strategy={strategy}
        onClose={() => setExportOpen(false)}
      />

      {deployTarget ? (
        <DeployDialog
          versions={[
            {
              id: deployTarget.versionId,
              version: deployTarget.version,
            },
          ]}
          defaultVersionId={deployTarget.versionId}
          defaultSymbol={deployTarget.strategy.symbol}
          defaultTimeframe={deployTarget.strategy.timeframe}
          defaultRiskPct={deployTarget.strategy.risk.riskPerTradePct ?? 1}
          strategyName={deployTarget.name}
          defaultMaxOpenPositions={
            modelInfo(deployTarget.strategy.model).maxOpenPositions
          }
          defaultCloseAtR={modelInfo(deployTarget.strategy.model).closeAtR}
          defaultOpen
          onClose={() => setDeployTarget(null)}
        />
      ) : null}
      </div>
    </div>
  );
}

function AnonymousBanner() {
  const t = useT();
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-accent/25 bg-accent/[0.035] px-5 py-4 sm:flex-row sm:items-center sm:justify-between lg:col-span-2">
      <p className="text-[12px] leading-[1.75] text-ink/75">
        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-accent">
          {t("sin cuenta")}
        </span>
        <span aria-hidden="true" className="mx-2 text-line">
          ·
        </span>
        {t("Puedes editar y ejecutar backtests. Guardar, la IA y el historial piden sesión; el borrador se queda en esta pestaña.")}
      </p>
      <Link
        href="/login?next=/lab"
        className="shrink-0 self-start rounded-full border border-accent/35 bg-surface px-4 py-2 text-[12px] font-medium text-accent transition hover:border-accent/60 hover:bg-accent/[0.06] sm:self-auto"
      >
        {t("Entrar o crear cuenta")}
      </Link>
    </div>
  );
}

function stripIndicatorReferences(
  group: ConditionGroup | null,
  indicatorId: string,
): ConditionGroup | null {
  if (!group) return null;

  const conditions = group.conditions
    .map((node) =>
      "mode" in node ? stripIndicatorReferences(node, indicatorId) : node,
    )
    .filter((node): node is ConditionNode => node !== null)
    .filter((node) => {
      if ("mode" in node) return true;
      const usesIndicator = (operand: Operand) =>
        operand.type === "indicator" && operand.indicatorId === indicatorId;
      return !usesIndicator(node.left) && !usesIndicator(node.right);
    });

  return conditions.length > 0 ? { ...group, conditions } : null;
}

function SymbolPicker({
  market,
  value,
  onChange,
}: {
  market: Strategy["market"];
  value: string;
  onChange: (symbol: string) => void;
}) {
  const t = useT();
  const options: readonly string[] =
    market === "crypto" ? CRYPTO_SYMBOLS : FOREX_SYMBOLS;
  const known = options.includes(value);
  const [custom, setCustom] = useState(false);
  const [draft, setDraft] = useState("");

  return (
    <div className="mt-2 flex flex-col gap-2">
      <Field label={t("Símbolo")} help={HELP.lab.symbol}>
        <select
          value={custom ? "__custom" : value}
          onChange={(event) => {
            const next = event.target.value;
            if (next === "__custom") {
              setCustom(true);
              setDraft(known ? "" : value);
              return;
            }
            setCustom(false);
            onChange(next);
          }}
          className="field font-mono"
        >
          {!known && value.length > 0 ? (
            <option value={value}>{value}</option>
          ) : null}
          {options.map((symbol) => (
            <option key={symbol} value={symbol}>
              {displaySymbol(symbol)}
            </option>
          ))}
          <option value="__custom">{t("Otro símbolo…")}</option>
        </select>
      </Field>

      {custom ? (
        <input
          value={draft}
          onChange={(event) => {
            const next = event.target.value.toUpperCase().replace(/\s+/g, "");
            setDraft(next);
            if (next.length > 0) onChange(next);
          }}
          placeholder={
            market === "crypto" ? t("p. ej. MATICUSDT") : t("p. ej. EURJPY")
          }
          maxLength={20}
          aria-label={t("Símbolo personalizado")}
          className="field font-mono"
        />
      ) : null}

      <p className="text-[10px] leading-relaxed text-muted/70">
        {market === "crypto"
          ? t("Binance: el par debe existir en el exchange.")
          : t("Forex y metales vía Yahoo Finance.")}
      </p>
    </div>
  );
}

function Field({
  label,
  help,
  children,
  className = "",
}: {
  label: string;
  help?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const t = useT();

  return (
    <label className={`flex h-full flex-col ${className}`}>
      <span className="mb-1.5 flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-muted/80">
        {label}
        {help ? <FieldHelp text={help} label={`${t("Qué es")} ${label}`} /> : null}
      </span>
      {/* En una fila, las etiquetas pueden ocupar una o dos líneas. Empujar el
          control al fondo mantiene todos los campos alineados. */}
      <div className="mt-auto">{children}</div>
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
      className="field font-mono"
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
    tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-ink";

  return (
    <div className="bg-surface px-5 py-4">
      <p className="text-[10px] uppercase tracking-[0.14em] text-muted/80">
        {label}
      </p>
      <p className={`mt-2 font-mono text-[19px] leading-none ${toneClass}`}>
        {value}
      </p>
      {hint && (
        <p className="mt-1 font-mono text-[10px] text-muted/60">{hint}</p>
      )}
    </div>
  );
}