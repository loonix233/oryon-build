"use client";

import type { EquityPoint } from "@/lib/backtest/types";
import { formatNumber, formatPct } from "@/lib/format";
import { useT } from "@/components/I18nProvider";

interface EquityChartProps {
  points: EquityPoint[];
  initialEquity: number;
  /** Curva de buy & hold alineada con la muestra. */
  benchmark?: EquityPoint[];
  /** Nombre de la serie principal. Por defecto, «estrategia». */
  seriesLabel?: string;
  /** Nombre de la serie de referencia. Por defecto, «buy & hold». */
  benchmarkLabel?: string;
  /** Título del panel. */
  title?: string;
}

const WIDTH = 1000;
const HEIGHT = 300;
const PADDING_X = 8;
const PADDING_Y = 14;

export function EquityChart({
  points,
  initialEquity,
  benchmark = [],
  seriesLabel = "estrategia",
  benchmarkLabel = "buy & hold",
  title = "Curva de equity",
}: EquityChartProps) {
  const t = useT();
  if (points.length < 2) {
    return (
      <div className="flex h-72 items-center justify-center rounded-xl border border-line bg-surface text-[13px] text-muted">
        {t("Ejecuta un backtest para ver la curva de equity.")}
      </div>
    );
  }

  const values = points.map((point) => point.equity);
  const benchmarkValues = benchmark.map((point) => point.equity);
  const rawMin = Math.min(...values, ...benchmarkValues, initialEquity);
  const rawMax = Math.max(...values, ...benchmarkValues, initialEquity);
  const span = rawMax - rawMin || rawMax * 0.01 || 1;
  const min = rawMin - span * 0.06;
  const max = rawMax + span * 0.06;

  const x = (index: number) =>
    PADDING_X + (index / (points.length - 1)) * (WIDTH - PADDING_X * 2);
  const y = (value: number) =>
    HEIGHT - PADDING_Y - ((value - min) / (max - min)) * (HEIGHT - PADDING_Y * 2);

  const line = points
    .map(
      (point, index) =>
        `${index === 0 ? "M" : "L"}${x(index).toFixed(2)},${y(point.equity).toFixed(2)}`,
    )
    .join(" ");

  const area = `${line} L${x(points.length - 1).toFixed(2)},${HEIGHT - PADDING_Y} L${x(0).toFixed(2)},${HEIGHT - PADDING_Y} Z`;

  const benchmarkLine =
    benchmark.length >= 2
      ? benchmark
          .map((point, index) => {
            const bx =
              PADDING_X +
              (index / (benchmark.length - 1)) * (WIDTH - PADDING_X * 2);
            return `${index === 0 ? "M" : "L"}${bx.toFixed(2)},${y(
              point.equity,
            ).toFixed(2)}`;
          })
          .join(" ")
      : null;

  const finalEquity = points[points.length - 1].equity;
  const positive = finalEquity >= initialEquity;
  const stroke = positive ? "#157f5b" : "#b4453b";

  const drawdownMax = points.reduce(
    (worst, point) => Math.max(worst, point.drawdownPct),
    0,
  );

  const changePct =
    initialEquity > 0
      ? ((finalEquity - initialEquity) / initialEquity) * 100
      : 0;

  return (
    <div className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface">
      <header className="flex items-baseline justify-between border-b border-line/70 px-5 py-3.5">
        <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
          {t(title)}
        </h3>
        <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 font-mono text-[11px]">
          <span className="text-muted">
            {t("equity")}{" "}
            <span className="text-ink">{formatNumber(finalEquity, 0)}</span>
          </span>
          <span className="text-muted">
            {t("dd máx")}{" "}
            <span className="text-down">{formatNumber(drawdownMax)}%</span>
          </span>
          <span className={positive ? "text-up" : "text-down"}>
            {formatPct(changePct)}
          </span>
          {benchmarkLine && (
            <span className="flex items-center gap-3 text-muted/70">
              <span className="flex items-center gap-1">
                <span className="h-0.5 w-4 bg-up" />
                {t(seriesLabel)}
              </span>
              <span className="flex items-center gap-1">
                <span className="h-0.5 w-4 border-t border-dashed border-accent-2" />
                {t(benchmarkLabel)}
              </span>
            </span>
          )}
        </div>
      </header>

      <div className="px-2 pt-3">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio="none"
          className="h-64 w-full"
          role="img"
          aria-label={t("Curva de equity del backtest")}
        >
          <defs>
            <linearGradient id="equity-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={stroke} stopOpacity="0.16" />
              <stop offset="100%" stopColor={stroke} stopOpacity="0" />
            </linearGradient>
          </defs>

          <line
            x1={PADDING_X}
            x2={WIDTH - PADDING_X}
            y1={y(initialEquity)}
            y2={y(initialEquity)}
            stroke="#e3dcd1"
            strokeDasharray="3 7"
            strokeWidth="1"
          />

          <path d={area} fill="url(#equity-fill)" />
          <path
            d={line}
            fill="none"
            stroke={stroke}
            strokeWidth="1.5"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />

          {benchmarkLine && (
            <path
              d={benchmarkLine}
              fill="none"
              stroke="#b45309"
              strokeWidth="1.2"
              strokeDasharray="4 4"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              opacity="0.85"
            />
          )}
        </svg>
      </div>

      <div className="flex justify-between border-t border-line/70 px-5 py-2.5 font-mono text-[10px] tracking-wide text-muted/70">
        <span>{formatDate(points[0].time)}</span>
        <span>{formatDate(points[points.length - 1].time)}</span>
      </div>
    </div>
  );
}

function formatDate(time: number): string {
  return new Date(time).toLocaleDateString("es-ES", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}
