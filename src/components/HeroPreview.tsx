"use client";

import { useT } from "@/components/I18nProvider";

const EQUITY = [
  100, 101.2, 100.4, 102.1, 103.8, 103.1, 104.9, 106.2, 105.4, 107.1, 108.9,
  108.2, 109.6, 111.4, 110.2, 112.3, 113.9, 113.1, 115.4, 116.8, 115.9, 117.6,
  119.2, 118.4, 120.1, 121.8, 120.9, 122.6, 124.1, 123.4, 125.2, 126.4, 125.6,
  127.1, 128.6, 127.8, 129.4, 130.9, 130.1, 131.8, 133.2, 132.4, 134.1, 135.6,
];

const W = 320;
const H = 120;

function buildPath(): string {
  const min = Math.min(...EQUITY);
  const max = Math.max(...EQUITY);
  const span = max - min || 1;

  return EQUITY.map((value, index) => {
    const x = (index / (EQUITY.length - 1)) * W;
    const y = H - ((value - min) / span) * (H - 8) - 4;
    return `${index === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
}

export function HeroPreview() {
  const t = useT();
  const line = buildPath();
  const area = `${line} L${W},${H} L0,${H} Z`;

  return (
    <div className="relative">
      <div className="absolute -inset-6 -z-10 rounded-[2rem] bg-accent/[0.06] blur-2xl" />

      <div className="card-shadow rounded-2xl border border-line bg-surface p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-[12px] text-ink">BTCUSD</span>
            <span className="font-mono text-[10px] text-muted">· 1h</span>
          </div>
          <span className="rounded-full border border-accent-2/25 bg-accent-2/[0.07] px-2.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.18em] text-accent-2">
            {t("backtest")}
          </span>
        </div>

        <div className="mt-5 flex items-end justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-[0.16em] text-muted">
              {t("retorno neto")}
            </p>
            <p className="mt-1 font-mono text-[30px] leading-none text-up">
              +12.42%
            </p>
          </div>
          <p className="font-mono text-[11px] text-muted">{t("1.500 velas")}</p>
        </div>

        <div className="mt-4 -mx-1">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            className="h-28 w-full"
            aria-hidden
          >
            <defs>
              <linearGradient id="hero-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#157f5b" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#157f5b" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={area} fill="url(#hero-fill)" />
            <path
              d={line}
              fill="none"
              stroke="#157f5b"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-px overflow-hidden rounded-lg bg-line/70">
          {[
            { label: t("win rate"), value: "41.7%" },
            { label: t("dd máx"), value: "6.81%" },
            { label: t("sharpe"), value: "1.24" },
          ].map((metric) => (
            <div key={metric.label} className="bg-surface px-3 py-2.5">
              <p className="text-[9px] uppercase tracking-[0.14em] text-muted">
                {metric.label}
              </p>
              <p className="mt-1 font-mono text-[13px] text-ink">
                {metric.value}
              </p>
            </div>
          ))}
        </div>

        <p className="mt-3 text-center font-mono text-[9px] tracking-wide text-muted/70">
          {t("datos sintéticos · resultado reproducible")}
        </p>
      </div>
    </div>
  );
}
