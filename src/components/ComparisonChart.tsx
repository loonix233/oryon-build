"use client";

import { useT } from "@/components/I18nProvider";
import type { EquityPoint } from "@/lib/backtest/types";
import { COMPARE_COLORS } from "@/lib/compare";
import { formatPct } from "@/lib/format";

export interface ComparisonSeries {
  id: string;
  label: string;
  version: number;
  points: EquityPoint[];
}

const WIDTH = 1000;
const HEIGHT = 320;
const PADDING_X = 10;
const PADDING_Y = 18;

/**
 * Normaliza cada curva a base 100 para poder comparar ejecuciones con distinto
 * capital, símbolo o número de velas.
 */
function normalize(points: EquityPoint[]): { index: number; value: number }[] {
  if (points.length === 0) return [];
  const base = points[0].equity || 1;

  return points.map((point, index) => ({
    index: points.length === 1 ? 0 : index / (points.length - 1),
    value: (point.equity / base) * 100,
  }));
}

export function ComparisonChart({ series }: { series: ComparisonSeries[] }) {
  const t = useT();
  const usable = series
    .map((item, index) => ({
      ...item,
      color: COMPARE_COLORS[index % COMPARE_COLORS.length],
      values: normalize(item.points),
    }))
    .filter((item) => item.values.length > 1);

  if (usable.length === 0) {
    return (
      <div className="flex h-72 items-center justify-center rounded-xl border border-dashed border-line bg-surface px-6 text-center text-[13px] text-muted">
        {t("Las ejecuciones seleccionadas no guardaron curva de equity.")}
      </div>
    );
  }

  const all = usable.flatMap((item) => item.values.map((point) => point.value));
  const rawMin = Math.min(...all, 100);
  const rawMax = Math.max(...all, 100);
  const span = rawMax - rawMin || Math.max(rawMax * 0.01, 1);
  const min = rawMin - span * 0.08;
  const max = rawMax + span * 0.08;

  const x = (progress: number) =>
    PADDING_X + progress * (WIDTH - PADDING_X * 2);
  const y = (value: number) =>
    HEIGHT - PADDING_Y - ((value - min) / (max - min)) * (HEIGHT - PADDING_Y * 2);

  const ticks = [max, (max + min) / 2, min];

  return (
    <div className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface">
      <header className="flex flex-wrap items-baseline justify-between gap-3 border-b border-line/70 px-5 py-3.5">
        <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
          {t("Curva de equity normalizada")}
        </h3>
        <p className="font-mono text-[10px] tracking-wide text-muted/70">
          {t("base 100 · eje X = avance del backtest")}
        </p>
      </header>

      <div className="flex flex-wrap gap-x-6 gap-y-2 px-5 py-3">
        {usable.map((item) => {
          const final = item.values[item.values.length - 1].value;
          const change = final - 100;

          return (
            <span
              key={item.id}
              className="flex items-center gap-2 font-mono text-[10px] text-muted"
            >
              <span
                className="h-0.5 w-5 rounded-full"
                style={{ background: item.color }}
              />
              {t(item.label)}
              <span className={change >= 0 ? "text-up" : "text-down"}>
                {formatPct(change)}
              </span>
            </span>
          );
        })}
      </div>

      <div className="px-2 pt-2">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio="none"
          className="h-72 w-full"
          role="img"
          aria-label={t("Comparación de curvas de equity")}
        >
          {ticks.map((tick) => (
            <line
              key={tick}
              x1={PADDING_X}
              x2={WIDTH - PADDING_X}
              y1={y(tick)}
              y2={y(tick)}
              stroke="#eee8de"
              strokeWidth="1"
            />
          ))}

          <line
            x1={PADDING_X}
            x2={WIDTH - PADDING_X}
            y1={y(100)}
            y2={y(100)}
            stroke="#c9c0b2"
            strokeDasharray="3 7"
            strokeWidth="1"
          />

          {usable.map((item) => {
            const path = item.values
              .map(
                (point, index) =>
                  `${index === 0 ? "M" : "L"}${x(point.index).toFixed(2)},${y(
                    point.value,
                  ).toFixed(2)}`,
              )
              .join(" ");

            return (
              <path
                key={item.id}
                d={path}
                fill="none"
                stroke={item.color}
                strokeWidth="1.6"
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
        </svg>
      </div>

      <div className="flex justify-between border-t border-line/70 px-5 py-2.5 font-mono text-[10px] tracking-wide text-muted/70">
        <span>{t("inicio")}</span>
        <span>{t("fin del backtest")}</span>
      </div>
    </div>
  );
}
