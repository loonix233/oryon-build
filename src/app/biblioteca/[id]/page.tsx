import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import { CloneStrategyButton } from "@/components/CloneStrategyButton";
import { EquityChart } from "@/components/EquityChart";
import { Nav } from "@/components/Nav";
import { formatDateTime, formatNumber, formatPct } from "@/lib/format";
import { displaySymbol } from "@/lib/market/symbols";
import { getT } from "@/lib/i18n/server";
import { getPublicStrategy } from "@/lib/library/strategies";
import { LEGAL } from "@/lib/legal/config";
import { seoMetadata } from "@/lib/seo/metadata";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  await connection();
  const { id } = await params;
  const strategy = await getPublicStrategy(id);
  if (!strategy) return { title: "Estrategia pública" };
  return seoMetadata({
    path: `/biblioteca/${id}`,
    title: `${strategy.title} · Biblioteca Oryon`,
    description: strategy.summary.slice(0, 160),
    eyebrow: "estrategia pública",
    type: "article",
  });
}

export default async function PublicStrategyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const t = await getT();
  const { id } = await params;
  const strategy = await getPublicStrategy(id);
  if (!strategy) notFound();

  const metrics = strategy.metrics;
  const desktop = process.env.ORYON_DESKTOP_AUTOLOGIN === "true";
  const equityCurve = strategy.equityCurve;

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-12">
        <Link
          href="/biblioteca"
          className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted transition hover:text-accent"
        >
          ← {t("biblioteca")}
        </Link>

        <header className="mt-5 flex flex-col gap-5 border-b border-line pb-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[9px] uppercase tracking-[0.2em] text-muted">
              <span>{strategy.market}</span>
              <span>·</span>
              <span>{displaySymbol(strategy.symbol)}</span>
              <span>·</span>
              <span>{strategy.timeframe}</span>
              <span>·</span>
              <span>v{strategy.version}</span>
              {strategy.rank > 0 && (
                <span className="rounded-full border border-line bg-surface-2 px-2 py-0.5 text-[8px] tracking-[0.1em]">
                  #{strategy.rank}
                </span>
              )}
            </div>
            <h1 className="mt-3 font-display text-[38px] leading-none tracking-tight text-ink">
              {strategy.title}
            </h1>
            <p className="mt-3 max-w-2xl text-[13px] leading-[1.8] text-muted">
              {strategy.summary || t("Sin resumen.")}
            </p>
            <p className="mt-3 text-[11px] text-muted">
              {t("por")}{" "}
              {desktop ? (
                <span className="font-medium text-ink">
                  {strategy.author.name}
                </span>
              ) : (
                <Link
                  href={`/u/${strategy.author.id}`}
                  className="font-medium text-ink underline decoration-line underline-offset-2 hover:text-accent"
                >
                  {strategy.author.name}
                </Link>
              )}{" "}
              · {t("publicada")}{" "}
              {formatDateTime(new Date(strategy.publishedAt))} ·{" "}
              {strategy.clones} {t("clones")}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {strategy.tags.map((tag) => (
                <Link
                  key={tag}
                  href={`/biblioteca?tag=${encodeURIComponent(tag)}`}
                  className="rounded-full border border-line/70 bg-surface-2/60 px-2 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.1em] text-muted transition hover:border-accent/30 hover:text-accent"
                >
                  {tag}
                </Link>
              ))}
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-start gap-2">
            <CloneStrategyButton
              shareId={strategy.id}
              strategy={strategy.strategy}
            />
            {desktop ? null : (
              <Link
                href={`/u/${strategy.author.id}`}
                className="rounded-full border border-line bg-surface px-4 py-2 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
              >
                {t("Ver perfil del autor")}
              </Link>
            )}
          </div>
        </header>

        <section className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Metric
            label={t("Retorno neto")}
            value={metrics.hasMetrics ? formatPct(metrics.netProfitPct) : "—"}
            tone={
              metrics.hasMetrics && metrics.netProfitPct >= 0 ? "up" : "down"
            }
          />
          <Metric
            label={t("Drawdown máx.")}
            value={
              metrics.hasMetrics
                ? `${formatNumber(metrics.maxDrawdownPct)}%`
                : "—"
            }
            tone="down"
          />
          <Metric
            label={t("Operaciones")}
            value={metrics.hasMetrics ? String(metrics.totalTrades) : "—"}
          />
          <Metric
            label={t("Win rate")}
            value={
              metrics.hasMetrics
                ? `${formatNumber(metrics.winRatePct, 1)}%`
                : "—"
            }
          />
          <Metric
            label={t("Sharpe")}
            value={
              metrics.sharpe === null ? "—" : formatNumber(metrics.sharpe)
            }
          />
          <Metric
            label={t("Ranking")}
            value={strategy.rank > 0 ? `#${strategy.rank}` : "—"}
          />
          <Metric
            label={t("Backtest")}
            value={
              strategy.runAt
                ? formatDateTime(new Date(strategy.runAt))
                : t("sin backtest")
            }
          />
          <Metric
            label={t("Datos")}
            value={
              strategy.dataSource === "real"
                ? strategy.provider || t("reales")
                : t("sintéticos")
            }
            hint={
              strategy.bars > 0
                ? `${strategy.bars.toLocaleString("es-ES")} ${t("velas")}`
                : undefined
            }
          />
        </section>

        {equityCurve.length >= 2 && (
          <div className="mt-4">
            <EquityChart
              points={equityCurve}
              initialEquity={equityCurve[0].equity}
              seriesLabel="pública"
              title="Curva del backtest guardado"
            />
          </div>
        )}

        <section className="mt-4 grid gap-4 md:grid-cols-2">
          <article className="card-shadow-sm rounded-xl border border-line bg-surface p-5">
            <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
              {t("Entrada")}
            </h2>
            <dl className="mt-3 space-y-3 text-[12px] leading-relaxed">
              <div>
                <dt className="text-muted">{t("Largo")}</dt>
                <dd className="mt-0.5 text-ink/85">{strategy.entryLong}</dd>
              </div>
              <div>
                <dt className="text-muted">{t("Corto")}</dt>
                <dd className="mt-0.5 text-ink/85">{strategy.entryShort}</dd>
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
                <dd className="mt-0.5 text-ink/85">{strategy.exitLong}</dd>
              </div>
              <div>
                <dt className="text-muted">{t("Corto")}</dt>
                <dd className="mt-0.5 text-ink/85">{strategy.exitShort}</dd>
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
                {formatNumber(strategy.strategy.risk.positionSizePct, 1)}%
              </dd>
            </div>
            <div>
              <dt className="text-muted/60">{t("stop")}</dt>
              <dd className="mt-0.5 text-ink/85">
                {strategy.strategy.risk.stopLossMode === "none"
                  ? "—"
                  : strategy.strategy.risk.stopLossMode === "percent"
                    ? `${formatNumber(strategy.strategy.risk.stopLossPct ?? 0, 2)}%`
                    : `${strategy.strategy.risk.stopLossMode} ${formatNumber(
                        strategy.strategy.risk.stopLossMode === "atr"
                          ? strategy.strategy.risk.stopLossAtrMultiple
                          : strategy.strategy.risk.stopLossLookback,
                        1,
                      )}`}
              </dd>
            </div>
            <div>
              <dt className="text-muted/60">{t("objetivo")}</dt>
              <dd className="mt-0.5 text-ink/85">
                {strategy.strategy.risk.takeProfitMode === "none"
                  ? "—"
                  : strategy.strategy.risk.takeProfitMode === "percent"
                    ? `${formatNumber(strategy.strategy.risk.takeProfitPct ?? 0, 2)}%`
                    : `${strategy.strategy.risk.takeProfitMode} ${formatNumber(
                        strategy.strategy.risk.takeProfitMode === "atr"
                          ? strategy.strategy.risk.takeProfitAtrMultiple
                          : strategy.strategy.risk.takeProfitLookback,
                        1,
                      )}`}
              </dd>
            </div>
            <div>
              <dt className="text-muted/60">{t("costes")}</dt>
              <dd className="mt-0.5 text-ink/85">
                {formatNumber(
                  strategy.strategy.costs.spreadPct +
                    strategy.strategy.costs.commissionPct +
                    strategy.strategy.costs.slippagePct,
                  3,
                )}
                %
              </dd>
            </div>
          </dl>
        </section>

        {strategy.author.bio && (
          <section className="card-shadow-sm mt-4 rounded-xl border border-line bg-surface p-5">
            <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
              {t("Sobre el autor")}
            </h2>
            <p className="mt-2 text-[12px] leading-relaxed text-muted">
              {strategy.author.bio}
            </p>
            <Link
              href={`/u/${strategy.author.id}`}
              className="mt-3 inline-block font-mono text-[10px] uppercase tracking-[0.14em] text-accent hover:underline"
            >
              {t("Ver todas sus estrategias")} →
            </Link>
          </section>
        )}

        {!metrics.hasMetrics && (
          <p className="mt-4 rounded-xl border border-accent-2/30 bg-accent-2/[0.05] px-4 py-3 text-[11.5px] leading-relaxed text-accent-2">
            {t(
              "El autor no ha guardado un backtest de esta versión. Puedes clonarla y probarla con tus datos.",
            )}
          </p>
        )}

        <p className="mt-6 text-[11px] leading-relaxed text-muted/70">
          {t(
            "El ranking es una ordenación por retorno ajustado por drawdown y muestra. No es una recomendación de inversión.",
          )}{" "}
          <Link href="/empezar" className="text-accent hover:underline">
            {t("Probar en el laboratorio")}
          </Link>
          {" · "}
          <a
            href={`mailto:${LEGAL.email}?subject=${encodeURIComponent(
              `Reportar estrategia ${strategy.title}`,
            )}`}
            className="text-muted transition hover:text-down"
          >
            {t("Reportar contenido")}
          </a>
        </p>
      </main>
    </>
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
  return (
    <div className="rounded-xl border border-line bg-surface px-4 py-3.5">
      <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted/60">
        {label}
      </p>
      <p
        className={`mt-1 font-mono text-[17px] ${
          tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-ink"
        }`}
      >
        {value}
      </p>
      {hint && <p className="mt-0.5 text-[10px] text-muted/70">{hint}</p>}
    </div>
  );
}
