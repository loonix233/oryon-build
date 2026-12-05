import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CopyToLabButton } from "@/components/CopyToLabButton";
import { Nav } from "@/components/Nav";
import type { BacktestMetrics } from "@/lib/backtest/types";
import { formatDateTime, formatNumber, formatPct } from "@/lib/format";
import { displaySymbol } from "@/lib/market/symbols";
import { getT } from "@/lib/i18n/server";
import { validateStrategy } from "@/lib/strategy/schema";
import { groupLabel } from "@/lib/strategy/describe";
import { findSharedVersion } from "@/lib/strategy/share";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: t("Estrategia compartida"),
    robots: { index: false, follow: false },
  };
}

export default async function SharedStrategyPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const t = await getT();
  const { token } = await params;
  const shared = await findSharedVersion(token);
  if (!shared) notFound();

  const validation = validateStrategy(shared.version.definition);
  if (!validation.ok) notFound();

  const strategy = validation.strategy;
  const run = shared.version.runs[0] ?? null;
  const metrics = run
    ? (run.metrics as Partial<BacktestMetrics> | null)
    : null;

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-12">
        <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
          <span className="h-px w-6 bg-accent/40" />
          {t("Enlace de solo lectura")}
        </p>

        <header className="mt-4 flex flex-col gap-5 border-b border-line pb-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h1 className="font-display text-[36px] leading-none tracking-tight text-ink">
              {t(strategy.name)}
            </h1>
            <p className="mt-3 max-w-2xl text-[13px] leading-[1.8] text-muted">
              {t(strategy.description)}
            </p>
            <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.16em] text-muted/70">
              {strategy.market} · {displaySymbol(strategy.symbol)} · {strategy.timeframe} · v
              {shared.version.version} ·{" "}
              {formatDateTime(shared.version.createdAt)}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-start gap-2">
            <a
              href={`/api/shares/${token}`}
              className="rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
            >
              {t("Descargar JSON")}
            </a>
            <CopyToLabButton strategy={strategy} />
          </div>
        </header>

        <section className="mt-6 grid gap-4 md:grid-cols-2">
          <article className="card-shadow-sm rounded-xl border border-line bg-surface p-5">
            <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
              {t("Entrada")}
            </h2>
            <dl className="mt-3 space-y-3 text-[12px] leading-relaxed">
              <div>
                <dt className="text-muted">{t("Largo")}</dt>
                <dd className="mt-0.5 text-ink/85">
                  {groupLabel(strategy.entry.long, strategy.indicators)}
                </dd>
              </div>
              <div>
                <dt className="text-muted">{t("Corto")}</dt>
                <dd className="mt-0.5 text-ink/85">
                  {groupLabel(strategy.entry.short, strategy.indicators)}
                </dd>
              </div>
            </dl>
          </article>

          <article className="card-shadow-sm rounded-xl border border-line bg-surface p-5">
            <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
              {t("Salida")}
            </h2>
            <dl className="mt-3 space-y-3 text-[12px] leading-relaxed">
              <div>
                <dt className="text-muted">{t("Largo")}</dt>
                <dd className="mt-0.5 text-ink/85">
                  {groupLabel(strategy.exit.long, strategy.indicators)}
                </dd>
              </div>
              <div>
                <dt className="text-muted">{t("Corto")}</dt>
                <dd className="mt-0.5 text-ink/85">
                  {groupLabel(strategy.exit.short, strategy.indicators)}
                </dd>
              </div>
            </dl>
          </article>
        </section>

        <section className="card-shadow-sm mt-4 rounded-xl border border-line bg-surface p-5">
          <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            {t("Riesgo y costes")}
          </h2>
          <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 font-mono text-[11px] sm:grid-cols-4">
            <div>
              <dt className="text-muted/60">{t("tamaño")}</dt>
              <dd className="mt-0.5 text-ink/85">
                {formatNumber(strategy.risk.positionSizePct, 1)}%
              </dd>
            </div>
            <div>
              <dt className="text-muted/60">{t("stop")}</dt>
              <dd className="mt-0.5 text-ink/85">
                {strategy.risk.stopLossMode === "none"
                  ? "—"
                  : strategy.risk.stopLossMode === "percent"
                    ? `${formatNumber(strategy.risk.stopLossPct ?? 0, 2)}%`
                    : `${strategy.risk.stopLossMode} ${formatNumber(
                        strategy.risk.stopLossMode === "atr"
                          ? strategy.risk.stopLossAtrMultiple
                          : strategy.risk.stopLossLookback,
                        1,
                      )}`}
              </dd>
            </div>
            <div>
              <dt className="text-muted/60">{t("objetivo")}</dt>
              <dd className="mt-0.5 text-ink/85">
                {strategy.risk.takeProfitMode === "none"
                  ? "—"
                  : strategy.risk.takeProfitMode === "percent"
                    ? `${formatNumber(strategy.risk.takeProfitPct ?? 0, 2)}%`
                    : `${strategy.risk.takeProfitMode} ${formatNumber(
                        strategy.risk.takeProfitMode === "atr"
                          ? strategy.risk.takeProfitAtrMultiple
                          : strategy.risk.takeProfitLookback,
                        1,
                      )}`}
              </dd>
            </div>
            <div>
              <dt className="text-muted/60">{t("costes")}</dt>
              <dd className="mt-0.5 text-ink/85">
                {formatNumber(
                  strategy.costs.spreadPct +
                    strategy.costs.commissionPct +
                    strategy.costs.slippagePct,
                  3,
                )}
                %
              </dd>
            </div>
          </dl>
        </section>

        <section className="card-shadow-sm mt-4 rounded-xl border border-line bg-surface p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
              {t("Último backtest")}
            </h2>
            {run && (
              <span className="font-mono text-[10px] text-muted/60">
                {displaySymbol(run.symbol)} · {run.timeframe} ·{" "}
                {run.bars.toLocaleString("es-ES")} {t("velas")} ·{" "}
                {formatDateTime(run.startedAt)}
              </span>
            )}
          </div>

          {metrics && typeof metrics.netProfitPct === "number" ? (
            <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Metric
                label={t("Retorno neto")}
                value={formatPct(metrics.netProfitPct)}
                tone={metrics.netProfitPct >= 0 ? "up" : "down"}
              />
              <Metric
                label={t("Drawdown máx.")}
                value={`${formatNumber(metrics.maxDrawdownPct ?? 0)}%`}
                tone="down"
              />
              <Metric
                label={t("Operaciones")}
                value={String(metrics.totalTrades ?? 0)}
              />
              <Metric
                label={t("Win rate")}
                value={`${formatNumber(metrics.winRatePct ?? 0, 1)}%`}
              />
            </dl>
          ) : (
            <p className="mt-3 text-[12px] leading-relaxed text-muted">
              {t(
                "El autor no ha registrado un backtest de esta versión. Puedes descargar el JSON y probarlo tú.",
              )}
            </p>
          )}
        </section>

        <p className="mt-6 text-[11px] leading-relaxed text-muted/70">
          {t(
            "Este enlace es de solo lectura. No muestra la cuenta del autor y puede revocarse en cualquier momento.",
          )}{" "}
          <Link href="/empezar" className="text-accent hover:underline">
            {t("Probar una estrategia propia")}
          </Link>
        </p>
      </main>
    </>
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
    <div className="rounded-lg border border-line/70 bg-surface-2/40 px-3 py-2.5">
      <dt className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/60">
        {label}
      </dt>
      <dd
        className={`mt-1 font-mono text-[14px] ${
          tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-ink"
        }`}
      >
        {value}
      </dd>
    </div>
  );
}
