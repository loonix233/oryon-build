import Link from "next/link";
import { CloneStrategyButton } from "@/components/CloneStrategyButton";
import { formatDate, formatNumber, formatPct } from "@/lib/format";
import { displaySymbol } from "@/lib/market/symbols";
import type { PublicStrategySummary } from "@/lib/library/strategies";

export function PublicStrategyCard({
  strategy,
  t,
}: {
  strategy: PublicStrategySummary;
  t: (key: string) => string;
}) {
  const metrics = strategy.metrics;
  const desktop = process.env.ORYON_DESKTOP_AUTOLOGIN === "true";

  return (
    <article className="card-shadow-sm flex h-full flex-col overflow-hidden rounded-xl border border-line bg-surface transition duration-200 hover:-translate-y-0.5 hover:border-accent/30">
      <div className="flex items-start justify-between gap-3 p-5 pb-3">
        <div className="min-w-0">
          <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-muted">
            {strategy.market} · {displaySymbol(strategy.symbol)} · {strategy.timeframe}
          </p>
          <Link
            href={`/biblioteca/${strategy.id}`}
            className="mt-2 block font-display text-[23px] leading-tight text-ink transition hover:text-accent"
          >
            {strategy.title}
          </Link>
          <p className="mt-1 text-[11px] text-muted">
            {t("por")}{" "}
            {desktop ? (
              <span className="text-ink/80">{strategy.author.name}</span>
            ) : (
              <Link
                href={`/u/${strategy.author.id}`}
                className="text-ink/80 underline decoration-line underline-offset-2 hover:text-accent"
              >
                {strategy.author.name}
              </Link>
            )}
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-line bg-surface-2 px-2 py-0.5 font-mono text-[9px] tracking-[0.1em] text-muted">
          #{strategy.rank}
        </span>
      </div>

      <p className="line-clamp-3 px-5 text-[12px] leading-[1.7] text-muted">
        {strategy.summary || t("Sin resumen.")}
      </p>

      <div className="mt-3 flex flex-wrap gap-1.5 px-5">
        {strategy.tags.slice(0, 5).map((tag) => (
          <Link
            key={tag}
            href={`/biblioteca?tag=${encodeURIComponent(tag)}`}
            className="rounded-full border border-line/70 bg-surface-2/60 px-2 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.1em] text-muted transition hover:border-accent/30 hover:text-accent"
          >
            {tag}
          </Link>
        ))}
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-px border-y border-line/70 bg-line/70 sm:grid-cols-4">
        <div className="bg-surface px-4 py-2.5">
          <dt className="text-[8.5px] uppercase tracking-[0.14em] text-muted">
            {t("retorno")}
          </dt>
          <dd
            className={`mt-0.5 font-mono text-[12px] ${
              metrics.netProfitPct >= 0 ? "text-up" : "text-down"
            }`}
          >
            {metrics.hasMetrics ? formatPct(metrics.netProfitPct) : "—"}
          </dd>
        </div>
        <div className="bg-surface px-4 py-2.5">
          <dt className="text-[8.5px] uppercase tracking-[0.14em] text-muted">
            {t("drawdown")}
          </dt>
          <dd className="mt-0.5 font-mono text-[12px] text-ink/85">
            {metrics.hasMetrics
              ? `${formatNumber(metrics.maxDrawdownPct)}%`
              : "—"}
          </dd>
        </div>
        <div className="bg-surface px-4 py-2.5">
          <dt className="text-[8.5px] uppercase tracking-[0.14em] text-muted">
            {t("operaciones")}
          </dt>
          <dd className="mt-0.5 font-mono text-[12px] text-ink/85">
            {metrics.hasMetrics ? metrics.totalTrades : "—"}
          </dd>
        </div>
        <div className="bg-surface px-4 py-2.5">
          <dt className="text-[8.5px] uppercase tracking-[0.14em] text-muted">
            {t("win rate")}
          </dt>
          <dd className="mt-0.5 font-mono text-[12px] text-ink/85">
            {metrics.hasMetrics
              ? `${formatNumber(metrics.winRatePct, 1)}%`
              : "—"}
          </dd>
        </div>
      </dl>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
        <div className="font-mono text-[9.5px] text-muted/70">
          {formatDate(new Date(strategy.publishedAt))} · {strategy.clones}{" "}
          {t("clones")}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/biblioteca/${strategy.id}`}
            className="rounded-full border border-line px-3 py-1.5 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
          >
            {t("Ver ficha")}
          </Link>
          <CloneStrategyButton
            shareId={strategy.id}
            strategy={strategy.strategy}
            compact
          />
        </div>
      </div>
    </article>
  );
}
