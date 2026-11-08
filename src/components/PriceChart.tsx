"use client";

import { useT } from "@/components/I18nProvider";
import { useState, type PointerEvent } from "react";
import type { AiChartPlan } from "@/lib/ai/chart-plan";
import type { ChartCandle, Trade } from "@/lib/backtest/types";
import { formatDateTime, formatNumber, formatPct, formatPrice } from "@/lib/format";

interface PriceChartProps {
  candles: ChartCandle[];
  trades: Trade[];
  symbol: string;
  timeframe: string;
  plan: AiChartPlan | null;
}

const WIDTH = 1000;
const HEIGHT = 340;
const PAD_LEFT = 8;
const PAD_RIGHT = 58;
const PAD_TOP = 16;
const PAD_BOTTOM = 22;
const PLOT_W = WIDTH - PAD_LEFT - PAD_RIGHT;
const PLOT_H = HEIGHT - PAD_TOP - PAD_BOTTOM;

const UP = "#157f5b";
const DOWN = "#b4453b";
const ENTRY = "#1c4a3a";

export function PriceChart({
  candles,
  trades,
  symbol,
  timeframe,
  plan,
}: PriceChartProps) {
  const t = useT();
  const [hover, setHover] = useState<number | null>(null);

  if (candles.length < 2) {
    return (
      <div className="flex h-72 items-center justify-center rounded-xl border border-line bg-surface text-[13px] text-muted">
        {t("Ejecuta un backtest para ver las velas.")}
      </div>
    );
  }

  let rawMin = Infinity;
  let rawMax = -Infinity;
  for (const candle of candles) {
    if (candle.low < rawMin) rawMin = candle.low;
    if (candle.high > rawMax) rawMax = candle.high;
  }

  // Si la IA propone un stop u objetivo fuera del rango dibujado, se amplía la
  // escala para que las tres líneas se vean juntas.
  if (plan && plan.action !== "wait") {
    for (const level of [plan.entry, plan.stop, plan.target]) {
      if (typeof level === "number" && Number.isFinite(level)) {
        if (level < rawMin) rawMin = level;
        if (level > rawMax) rawMax = level;
      }
    }
  }

  const span = rawMax - rawMin || rawMax * 0.01 || 1;
  const min = rawMin - span * 0.05;
  const max = rawMax + span * 0.05;

  const x = (index: number) =>
    PAD_LEFT + ((index + 0.5) / candles.length) * PLOT_W;
  const y = (price: number) =>
    PAD_TOP + (1 - (price - min) / (max - min)) * PLOT_H;

  const step = PLOT_W / candles.length;
  const bodyWidth = Math.max(1.1, step * 0.62);
  const times = candles.map((candle) => candle.time);

  const activeIndex = hover ?? candles.length - 1;
  const active = candles[activeIndex];
  const first = candles[0];
  const last = candles[candles.length - 1];
  const changePct =
    first.close > 0 ? ((last.close - first.close) / first.close) * 100 : 0;
  const candleChangePct =
    active.open > 0 ? ((active.close - active.open) / active.open) * 100 : 0;

  const ticks = Array.from({ length: 5 }, (_, index) =>
    max - ((max - min) * index) / 4,
  );

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0) return;

    const viewX = ((event.clientX - rect.left) / rect.width) * WIDTH;
    const raw = ((viewX - PAD_LEFT) / PLOT_W) * candles.length - 0.5;
    const index = Math.round(raw);

    setHover(Math.max(0, Math.min(candles.length - 1, index)));
  };

  const planVisible =
    plan !== null &&
    plan.action !== "wait" &&
    plan.entry !== null &&
    plan.stop !== null &&
    plan.target !== null;

  const planStartX = PAD_LEFT + PLOT_W * 0.68;

  return (
    <div className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/70 px-5 py-3.5">
        <div className="flex items-baseline gap-3">
          <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            {t("Velas")}
          </h3>
          <span className="font-mono text-[11px] text-ink">
            {symbol} · {timeframe}
          </span>
        </div>
        <div className="flex items-baseline gap-4 font-mono text-[11px]">
          <span className="text-ink">{formatPrice(last.close)}</span>
          <span className={changePct >= 0 ? "text-up" : "text-down"}>
            {formatPct(changePct)}
          </span>
          <span className="text-muted/60">
            {trades.length} {trades.length === 1 ? t("op") : t("ops")}
          </span>
        </div>
      </header>

      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-line/60 px-5 py-2.5 font-mono text-[10.5px]">
        <span className="text-muted">
          O <span className="text-ink/85">{formatPrice(active.open)}</span>
        </span>
        <span className="text-muted">
          H <span className="text-ink/85">{formatPrice(active.high)}</span>
        </span>
        <span className="text-muted">
          L <span className="text-ink/85">{formatPrice(active.low)}</span>
        </span>
        <span className="text-muted">
          C <span className="text-ink/85">{formatPrice(active.close)}</span>
        </span>
        <span className={candleChangePct >= 0 ? "text-up" : "text-down"}>
          {formatPct(candleChangePct)}
        </span>
        <span className="ml-auto text-[9.5px] uppercase tracking-[0.12em] text-muted/60">
          {hover === null ? t("última vela") : formatDateTime(new Date(active.time))}
        </span>
      </div>

      <div className="relative px-1 pt-2">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio="none"
          className="h-80 w-full touch-none"
          role="img"
          aria-label={`${t("Gráfico de velas")} · ${symbol} · ${timeframe} · ${t("operaciones del backtest")}`}
          onPointerMove={onPointerMove}
          onPointerLeave={() => setHover(null)}
        >
          {ticks.map((tick) => (
            <line
              key={`grid-${tick}`}
              x1={PAD_LEFT}
              x2={WIDTH - PAD_RIGHT}
              y1={y(tick)}
              y2={y(tick)}
              stroke="#e3dcd1"
              strokeWidth="1"
              strokeOpacity="0.75"
              vectorEffect="non-scaling-stroke"
            />
          ))}

          {candles.map((candle, index) => {
            const up = candle.close >= candle.open;
            const color = up ? UP : DOWN;
            const cx = x(index);
            const top = Math.min(y(candle.open), y(candle.close));
            const height = Math.max(1, Math.abs(y(candle.open) - y(candle.close)));

            return (
              <g key={candle.time}>
                <line
                  x1={cx}
                  x2={cx}
                  y1={y(candle.high)}
                  y2={y(candle.low)}
                  stroke={color}
                  strokeWidth="1"
                  strokeOpacity="0.8"
                  vectorEffect="non-scaling-stroke"
                />
                <rect
                  x={cx - bodyWidth / 2}
                  y={top}
                  width={bodyWidth}
                  height={height}
                  fill={color}
                  fillOpacity={up ? 0.88 : 0.94}
                />
              </g>
            );
          })}

          {trades.slice(-120).map((trade, index) => {
            const entryIndex = nearestIndex(times, trade.entryTime);
            const exitIndex = nearestIndex(times, trade.exitTime);
            const entryX = x(entryIndex);
            const exitX = x(exitIndex);
            const entryY = y(trade.entryPrice);
            const exitY = y(trade.exitPrice);
            const win = trade.pnl >= 0;
            const color = win ? UP : DOWN;
            const markerColor = trade.side === "long" ? UP : DOWN;

            return (
              <g key={`trade-${index}-${trade.entryIndex}`} opacity="0.8">
                <title>
                  {`${trade.side === "long" ? t("Largo") : t("Corto")} · ${t("entrada")} ${formatPrice(trade.entryPrice)} · ${t("salida")} ${formatPrice(trade.exitPrice)} · ${trade.pnl >= 0 ? "+" : ""}${formatNumber(trade.pnl)}`}
                </title>
                <line
                  x1={entryX}
                  y1={entryY}
                  x2={exitX}
                  y2={exitY}
                  stroke={color}
                  strokeWidth="1"
                  strokeDasharray="2 3"
                  strokeOpacity="0.55"
                  vectorEffect="non-scaling-stroke"
                />
                {trade.side === "long" ? (
                  <polygon
                    points={`${entryX},${entryY - 4.5} ${entryX - 3.5},${entryY + 2.5} ${entryX + 3.5},${entryY + 2.5}`}
                    fill={markerColor}
                  />
                ) : (
                  <polygon
                    points={`${entryX},${entryY + 4.5} ${entryX - 3.5},${entryY - 2.5} ${entryX + 3.5},${entryY - 2.5}`}
                    fill={markerColor}
                  />
                )}
                <circle
                  cx={exitX}
                  cy={exitY}
                  r="2.6"
                  fill="#ffffff"
                  stroke={color}
                  strokeWidth="1.2"
                  vectorEffect="non-scaling-stroke"
                />
              </g>
            );
          })}

          {planVisible && plan ? (
            <g>
              <line
                x1={planStartX}
                x2={WIDTH - PAD_RIGHT}
                y1={y(plan.entry as number)}
                y2={y(plan.entry as number)}
                stroke={ENTRY}
                strokeWidth="1.2"
                strokeDasharray="5 4"
                vectorEffect="non-scaling-stroke"
              />
              <line
                x1={planStartX}
                x2={WIDTH - PAD_RIGHT}
                y1={y(plan.stop as number)}
                y2={y(plan.stop as number)}
                stroke={DOWN}
                strokeWidth="1"
                strokeDasharray="3 4"
                vectorEffect="non-scaling-stroke"
              />
              <line
                x1={planStartX}
                x2={WIDTH - PAD_RIGHT}
                y1={y(plan.target as number)}
                y2={y(plan.target as number)}
                stroke={UP}
                strokeWidth="1"
                strokeDasharray="3 4"
                vectorEffect="non-scaling-stroke"
              />
            </g>
          ) : null}

          {hover !== null ? (
            <g pointerEvents="none">
              <line
                x1={x(activeIndex)}
                x2={x(activeIndex)}
                y1={PAD_TOP}
                y2={HEIGHT - PAD_BOTTOM}
                stroke="#17150f"
                strokeWidth="1"
                strokeDasharray="2 4"
                strokeOpacity="0.28"
                vectorEffect="non-scaling-stroke"
              />
              <line
                x1={PAD_LEFT}
                x2={WIDTH - PAD_RIGHT}
                y1={y(active.close)}
                y2={y(active.close)}
                stroke="#17150f"
                strokeWidth="1"
                strokeDasharray="2 4"
                strokeOpacity="0.18"
                vectorEffect="non-scaling-stroke"
              />
            </g>
          ) : null}
        </svg>

        <div className="pointer-events-none absolute bottom-0 right-0 top-2 w-14">
          {ticks.map((tick) => (
            <span
              key={`tick-${tick}`}
              style={{ top: `${(y(tick) / HEIGHT) * 100}%` }}
              className="absolute right-1 -translate-y-1/2 font-mono text-[9px] text-muted/65"
            >
              {formatPrice(tick)}
            </span>
          ))}
        </div>

        {hover !== null ? (
          <div
            className="pointer-events-none absolute top-2 z-10 rounded-lg border border-line bg-surface/95 px-3 py-2 shadow-sm backdrop-blur"
            style={{
              left: `${Math.max(14, Math.min(86, (x(activeIndex) / WIDTH) * 100))}%`,
              transform: "translateX(-50%)",
            }}
          >
            <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
              {formatDateTime(new Date(active.time))}
            </p>
            <p className="mt-1 font-mono text-[12px] text-ink">
              {formatPrice(active.close)}
            </p>
            <p className="mt-0.5 font-mono text-[9.5px] text-muted">
              O {formatPrice(active.open)} · H {formatPrice(active.high)} · L{" "}
              {formatPrice(active.low)}
            </p>
          </div>
        ) : null}
      </div>

      <div className="flex justify-between border-t border-line/70 px-5 py-2.5 font-mono text-[10px] tracking-wide text-muted/70">
        <span>{formatDateTime(new Date(first.time))}</span>
        <span className="hidden sm:inline">
          {formatDateTime(new Date(candles[Math.floor(candles.length / 2)].time))}
        </span>
        <span>{formatDateTime(new Date(last.time))}</span>
      </div>

      {planVisible && plan ? (
        <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-line/60 px-5 py-2.5 font-mono text-[10px]">
          <span className="text-accent">
            — {t("IA entrada")} {formatPrice(plan.entry as number)}
          </span>
          <span className="text-down">
            — {t("stop")} {formatPrice(plan.stop as number)}
          </span>
          <span className="text-up">
            — {t("objetivo")} {formatPrice(plan.target as number)}
          </span>
        </div>
      ) : null}
    </div>
  );
}

/** Índice de la vela más cercana a un instante (las velas llegan ordenadas). */
function nearestIndex(times: number[], time: number): number {
  let low = 0;
  let high = times.length - 1;

  while (low < high) {
    const mid = (low + high) >> 1;
    if (times[mid] < time) low = mid + 1;
    else high = mid;
  }

  if (low > 0 && Math.abs(times[low - 1] - time) < Math.abs(times[low] - time)) {
    return low - 1;
  }

  return low;
}
