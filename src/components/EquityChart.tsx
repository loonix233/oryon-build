"use client";

import type { EquityPoint } from "@/lib/backtest/types";

interface EquityChartProps {
  points: EquityPoint[];
  initialEquity: number;
}

const WIDTH = 1000;
const HEIGHT = 320;
const PADDING = 12;

export function EquityChart({ points, initialEquity }: EquityChartProps) {
  if (points.length < 2) {
    return (
      <div className="flex h-72 items-center justify-center rounded-lg border border-line bg-panel-2 text-sm text-muted">
        Ejecuta un backtest para ver la curva de equity.
      </div>
    );
  }

  const values = points.map((point) => point.equity);
  const rawMin = Math.min(...values, initialEquity);
  const rawMax = Math.max(...values, initialEquity);
  const span = rawMax - rawMin || rawMax * 0.01 || 1;
  const min = rawMin - span * 0.05;
  const max = rawMax + span * 0.05;

  const x = (index: number) =>
    PADDING + (index / (points.length - 1)) * (WIDTH - PADDING * 2);
  const y = (value: number) =>
    HEIGHT - PADDING - ((value - min) / (max - min)) * (HEIGHT - PADDING * 2);

  const line = points
    .map((point, index) => `${index === 0 ? "M" : "L"}${x(index).toFixed(2)},${y(point.equity).toFixed(2)}`)
    .join(" ");

  const area = `${line} L${x(points.length - 1).toFixed(2)},${HEIGHT - PADDING} L${x(0).toFixed(2)},${HEIGHT - PADDING} Z`;

  const finalEquity = points[points.length - 1].equity;
  const positive = finalEquity >= initialEquity;
  const stroke = positive ? "var(--color-up)" : "var(--color-down)";

  const drawdownMax = points.reduce(
    (worst, point) => Math.max(worst, point.drawdownPct),
    0,
  );

  return (
    <div className="rounded-lg border border-line bg-panel-2 p-4">
      <div className="mb-3 flex items-center justify-between font-mono text-[11px] uppercase tracking-widest text-muted">
        <span>curva de equity</span>
        <span>
          dd máx{" "}
          <span className={drawdownMax > 0 ? "text-down" : "text-muted"}>
            {drawdownMax.toFixed(2)}%
          </span>
        </span>
      </div>

      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        className="h-72 w-full"
        role="img"
        aria-label="Curva de equity del backtest"
      >
        <defs>
          <linearGradient id="equity-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity="0.22" />
            <stop offset="100%" stopColor={stroke} stopOpacity="0" />
          </linearGradient>
        </defs>

        <line
          x1={PADDING}
          x2={WIDTH - PADDING}
          y1={y(initialEquity)}
          y2={y(initialEquity)}
          stroke="var(--color-line)"
          strokeDasharray="4 6"
          strokeWidth="1"
        />

        <path d={area} fill="url(#equity-fill)" />
        <path
          d={line}
          fill="none"
          stroke={stroke}
          strokeWidth="1.8"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      <div className="mt-2 flex justify-between font-mono text-[11px] text-muted">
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
