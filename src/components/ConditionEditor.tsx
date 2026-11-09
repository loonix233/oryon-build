"use client";

import type {
  Comparator,
  Condition,
  ConditionGroup,
  IndicatorSpec,
  Operand,
} from "@/lib/strategy/schema";
import { TIMEFRAME_MINUTES, type Timeframe } from "@/lib/market/types";
import { FieldHelp } from "@/components/FieldHelp";
import { indicatorLabel } from "@/lib/strategy/indicator-meta";
import { HELP } from "@/lib/ui/help";
import { useT } from "@/components/I18nProvider";

const COMPARATORS: Array<{ value: Comparator; label: string }> = [
  { value: "gt", label: ">" },
  { value: "gte", label: "≥" },
  { value: "lt", label: "<" },
  { value: "lte", label: "≤" },
  { value: "crossAbove", label: "cruza ↑" },
  { value: "crossBelow", label: "cruza ↓" },
];

const PRICE_FIELDS = ["open", "high", "low", "close"] as const;
const HIGHER_TIMEFRAMES: Timeframe[] = ["5m", "15m", "1h", "4h", "1d"];

const PATTERNS: Array<{ value: string; label: string }> = [
  { value: "bullishEngulfing", label: "envolvente ↑" },
  { value: "bearishEngulfing", label: "envolvente ↓" },
  { value: "hammer", label: "martillo" },
  { value: "shootingStar", label: "estrella fugaz" },
  { value: "doji", label: "doji" },
  { value: "breakoutHigh", label: "ruptura máx" },
  { value: "breakoutLow", label: "ruptura mín" },
];

interface ConditionEditorProps {
  title: string;
  hint: string;
  group: ConditionGroup | null;
  indicators: IndicatorSpec[];
  timeframe: Timeframe;
  onChange: (group: ConditionGroup | null) => void;
}

export function ConditionEditor({
  title,
  hint,
  group,
  indicators,
  timeframe,
  onChange,
}: ConditionEditorProps) {
  const t = useT();
  const conditions: Condition[] = group
    ? group.conditions.filter((node): node is Condition => !("mode" in node))
    : [];

  const emit = (next: Condition[], mode: ConditionGroup["mode"]) => {
    onChange(
      next.length === 0 ? null : { mode, conditions: next },
    );
  };

  const addCondition = () => {
    const firstIndicator = indicators[0];
    const left: Operand = firstIndicator
      ? { type: "indicator", indicatorId: firstIndicator.id }
      : { type: "price", field: "close" };
    emit(
      [
        ...conditions,
        { left, op: "gt", right: { type: "constant", value: 0 } },
      ],
      group?.mode ?? "all",
    );
  };

  const updateCondition = (index: number, next: Condition) => {
    emit(
      conditions.map((condition, position) =>
        position === index ? next : condition,
      ),
      group?.mode ?? "all",
    );
  };

  const removeCondition = (index: number) => {
    emit(
      conditions.filter((_, position) => position !== index),
      group?.mode ?? "all",
    );
  };

  return (
    <div className="flex flex-col rounded-lg border border-line bg-surface">
      <header className="flex items-start justify-between gap-3 border-b border-line/70 px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[12px] font-medium text-ink">
            <p>{title}</p>
            <FieldHelp
              text={HELP.conditions.operators}
              label={t("Qué significan los operadores")}
            />
          </div>
          <p className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.14em] text-muted">
            {hint}
          </p>
        </div>

        {group && (
          <div className="flex shrink-0 overflow-hidden rounded-full border border-line">
            {(["all", "any"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => emit(conditions, mode)}
                className={`px-2.5 py-1 text-[10px] transition ${
                  group.mode === mode
                    ? "bg-accent text-paper"
                    : "text-muted hover:text-ink"
                }`}
              >
                {mode === "all" ? "todas" : "alguna"}
              </button>
            ))}
          </div>
        )}
      </header>

      <div className="flex flex-col gap-2 p-3">
        {conditions.length === 0 ? (
          <button
            type="button"
            onClick={addCondition}
            className="rounded-md border border-dashed border-line py-3 text-[11px] text-muted transition hover:border-accent/40 hover:text-accent"
          >
            {t("+ definir condición")}
          </button>
        ) : (
          conditions.map((condition, index) => (
            <div
              key={index}
              className="flex flex-wrap items-center gap-1.5"
            >
              <div className="min-w-[210px] flex-1">
                <OperandEditor
                  value={condition.left}
                  indicators={indicators}
                  timeframe={timeframe}
                  onChange={(left) =>
                    updateCondition(index, { ...condition, left })
                  }
                />
              </div>

              <select
                value={condition.op}
                onChange={(event) =>
                  updateCondition(index, {
                    ...condition,
                    op: event.target.value as Comparator,
                  })
                }
                className="field-sm w-[74px] shrink-0 text-center"
                aria-label={t("Comparador")}
              >
                {COMPARATORS.map((comparator) => (
                  <option key={comparator.value} value={comparator.value}>
                    {t(comparator.label)}
                  </option>
                ))}
              </select>

              <div className="min-w-[210px] flex-1">
                <OperandEditor
                  value={condition.right}
                  indicators={indicators}
                  timeframe={timeframe}
                  onChange={(right) =>
                    updateCondition(index, { ...condition, right })
                  }
                />
              </div>

              <button
                type="button"
                onClick={() => removeCondition(index)}
                className="shrink-0 px-1 text-[13px] leading-none text-muted/60 transition hover:text-down"
                aria-label={t("Eliminar condición")}
              >
                ×
              </button>
            </div>
          ))
        )}

        {conditions.length > 0 && (
          <button
            type="button"
            onClick={addCondition}
            className="self-start font-mono text-[10px] uppercase tracking-[0.14em] text-muted transition hover:text-accent"
          >
            {t("+ añadir")}
          </button>
        )}
      </div>
    </div>
  );
}

function OperandEditor({
  value,
  indicators,
  timeframe,
  onChange,
}: {
  value: Operand;
  indicators: IndicatorSpec[];
  timeframe: Timeframe;
  onChange: (operand: Operand) => void;
}) {
  const t = useT();
  const higherOptions = HIGHER_TIMEFRAMES.filter(
    (item) => TIMEFRAME_MINUTES[item] > TIMEFRAME_MINUTES[timeframe],
  );
  const switchType = (type: Operand["type"]) => {
    if (type === "price") {
      onChange({ type: "price", field: "close" });
    } else if (type === "indicator") {
      const first = indicators[0];
      onChange(
        first
          ? { type: "indicator", indicatorId: first.id }
          : { type: "price", field: "close" },
      );
    } else if (type === "pattern") {
      onChange({ type: "pattern", pattern: "bullishEngulfing", bars: 20 });
    } else if (type === "higherTimeframe") {
      const next = higherOptions[0] ?? "1d";
      onChange({
        type: "higherTimeframe",
        timeframe: next,
        source: "price",
        field: "close",
      });
    } else {
      onChange({ type: "constant", value: 0 });
    }
  };

  return (
    <div className="flex w-full min-w-0 flex-wrap items-center gap-1">
      <select
        value={value.type}
        onChange={(event) => switchType(event.target.value as Operand["type"])}
        className="field-sm w-[68px] shrink-0"
        aria-label={t("Tipo de operando")}
      >
        <option value="price">{t("precio")}</option>
        <option value="indicator">{t("ind.")}</option>
        <option value="higherTimeframe">{t("otra tf")}</option>
        <option value="pattern">{t("patrón")}</option>
        <option value="constant">{t("valor")}</option>
      </select>

      {value.type === "price" && (
        <select
          value={value.field}
          onChange={(event) =>
            onChange({
              type: "price",
              field: event.target.value as typeof PRICE_FIELDS[number],
            })
          }
          className="field-sm min-w-0 flex-1"
          aria-label={t("Campo de precio")}
        >
          {PRICE_FIELDS.map((field) => (
            <option key={field} value={field}>
              {field}
            </option>
          ))}
        </select>
      )}

      {value.type === "indicator" && (
        <select
          value={value.indicatorId}
          onChange={(event) =>
            onChange({ type: "indicator", indicatorId: event.target.value })
          }
          className="field-sm min-w-0 flex-1"
          aria-label={t("Indicador")}
        >
          {indicators.length === 0 ? (
            <option value="">{t("sin indicadores")}</option>
          ) : (
            indicators.map((indicator) => (
              <option key={indicator.id} value={indicator.id}>
                {indicatorLabel(indicator)}
              </option>
            ))
          )}
        </select>
      )}

      {value.type === "higherTimeframe" && (
        <>
          <select
            value={value.timeframe}
            onChange={(event) =>
              onChange({
                ...value,
                timeframe: event.target.value as Timeframe,
              })
            }
            className="field-sm w-[64px] shrink-0"
            aria-label={t("Temporalidad superior")}
          >
            {higherOptions.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <select
            value={value.source}
            onChange={(event) => {
              const source =
                event.target.value === "indicator" ? "indicator" : "price";
              const first = indicators[0];
              onChange(
                source === "indicator" && first
                  ? {
                      type: "higherTimeframe",
                      timeframe: value.timeframe,
                      source: "indicator",
                      indicatorId: first.id,
                      field: "close",
                    }
                  : {
                      type: "higherTimeframe",
                      timeframe: value.timeframe,
                      source: "price",
                      field: "close",
                    },
              );
            }}
            className="field-sm w-[64px] shrink-0"
            aria-label={t("Fuente de la temporalidad")}
          >
            <option value="price">{t("precio")}</option>
            <option value="indicator">{t("ind.")}</option>
          </select>
          {value.source === "price" ? (
            <select
              value={value.field}
              onChange={(event) =>
                onChange({
                  ...value,
                  field: event.target.value as typeof PRICE_FIELDS[number],
                })
              }
              className="field-sm min-w-0 flex-1"
              aria-label={t("Campo de precio")}
            >
              {PRICE_FIELDS.map((field) => (
                <option key={field} value={field}>
                  {field}
                </option>
              ))}
            </select>
          ) : (
            <select
              value={value.indicatorId ?? ""}
              onChange={(event) =>
                onChange({
                  ...value,
                  indicatorId: event.target.value || undefined,
                })
              }
              className="field-sm min-w-0 flex-1"
              aria-label={t("Indicador")}
            >
              {indicators.length === 0 ? (
                <option value="">{t("sin indicadores")}</option>
              ) : (
                indicators.map((indicator) => (
                  <option key={indicator.id} value={indicator.id}>
                    {indicatorLabel(indicator)}
                  </option>
                ))
              )}
            </select>
          )}
        </>
      )}

      {value.type === "pattern" && (
        <>
          <select
            value={value.pattern}
            onChange={(event) =>
              onChange({
                ...value,
                pattern: event.target.value as typeof value.pattern,
              })
            }
            className="field-sm min-w-0 flex-1"
            aria-label={t("Patrón")}
          >
            {PATTERNS.map((pattern) => (
              <option key={pattern.value} value={pattern.value}>
                {t(pattern.label)}
              </option>
            ))}
          </select>
          {(value.pattern === "breakoutHigh" ||
            value.pattern === "breakoutLow") && (
            <input
              type="number"
              min={2}
              max={200}
              value={value.bars}
              onChange={(event) =>
                onChange({ ...value, bars: Number(event.target.value) })
              }
              aria-label={t("Velas de la ruptura")}
              className="field-sm w-[52px] shrink-0 text-right font-mono"
            />
          )}
        </>
      )}

      {value.type === "constant" && (
        <input
          type="number"
          step="0.1"
          value={value.value}
          onChange={(event) =>
            onChange({
              type: "constant",
              value: Number(event.target.value),
            })
          }
          className="field-sm min-w-0 flex-1 font-mono"
          aria-label={t("Valor")}
        />
      )}
    </div>
  );
}
