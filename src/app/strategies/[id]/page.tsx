import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DeleteStrategyButton } from "@/components/DeleteStrategyButton";
import { DeployDialog } from "@/components/DeployDialog";
import { InstallInMt5Button } from "@/components/InstallInMt5Button";
import { Nav } from "@/components/Nav";
import { PublicLibraryPanel } from "@/components/PublicLibraryPanel";
import { RenameBotButton } from "@/components/RenameBotButton";
import { StrategyTransferActions } from "@/components/StrategyTransferActions";
import { TesterPanel } from "@/components/TesterPanel";
import { requireUser } from "@/lib/auth/session";
import {
  formatDate,
  formatDateTime,
  formatNumber,
  formatPct,
} from "@/lib/format";
import { displaySymbol } from "@/lib/market/symbols";
import { getStrategyDetail } from "@/lib/persistence/queries";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Estrategia") };
}

export default function StrategyPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ timeframe?: string }>;
}) {
  return (
    <>
      <Nav />

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-12">
        <Suspense fallback={<DetailSkeleton />}>
          <Detail params={params} searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}

async function Detail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ timeframe?: string }>;
}) {
  const t = await getT();
  const user = await requireUser();
  const { id } = await params;
  const { timeframe } = await searchParams;
  const strategy = await getStrategyDetail(user.id, id);

  if (!strategy) notFound();

  const requestedTimeframe =
    timeframe === "1m" ||
    timeframe === "5m" ||
    timeframe === "15m" ||
    timeframe === "1h" ||
    timeframe === "4h" ||
    timeframe === "1d"
      ? timeframe
      : strategy.timeframe;

  const latestVersion = strategy.versions.at(-1) ?? null;
  const totalRuns = strategy.versions.reduce(
    (sum, version) => sum + version.runCount,
    0,
  );
  const versions = [...strategy.versions].reverse();

  return (
    <>
      <Link
        href="/strategies"
        className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted transition hover:text-accent"
      >
        {t("← biblioteca")}
      </Link>

      <header className="mt-5 border-b border-line pb-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="font-mono text-[9px] uppercase tracking-[0.26em] text-muted">
              {strategy.market} · {displaySymbol(strategy.symbol)} · {strategy.timeframe}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <h1 className="font-display text-[36px] leading-none tracking-tight text-ink">
                {t(strategy.name)}
              </h1>
              <RenameBotButton
                kind="strategy"
                target={strategy.id}
                currentName={strategy.name}
              />
            </div>
            <p className="mt-3 max-w-2xl text-[13px] leading-[1.8] text-muted">
              {t(strategy.description)}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
            {latestVersion && (
              <Link
                href={`/lab?v=${latestVersion.id}`}
                className="rounded-full border border-accent bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90"
              >
                {t("Abrir v")}{latestVersion.version}
              </Link>
            )}
            {latestVersion && strategy.latestStrategy && (
              <DeployDialog
                versions={strategy.versions.map((version) => ({
                  id: version.id,
                  version: version.version,
                }))}
                defaultVersionId={latestVersion.id}
                defaultSymbol={strategy.latestStrategy.symbol}
                defaultTimeframe={requestedTimeframe}
                defaultRiskPct={strategy.latestStrategy.risk.positionSizePct}
                strategyName={t(strategy.name)}
              />
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 sm:justify-end">
          {totalRuns > 0 && (
            <Link
              href={`/strategies/${strategy.id}/comparar`}
              className="rounded-full border border-line bg-surface px-4 py-1.5 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
            >
              {t("Comparar ejecuciones")}
            </Link>
          )}
          <Link
            href={`/monitor?strategy=${strategy.id}`}
            className="rounded-full border border-line bg-surface px-4 py-1.5 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
          >
            {t("Vigilar cada día")}
          </Link>
          <Link
            href={`/diario?strategy=${strategy.id}`}
            className="rounded-full border border-line bg-surface px-4 py-1.5 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
          >
            {t("Diario de operaciones")}
          </Link>
          <StrategyTransferActions
            strategyId={strategy.id}
            versions={strategy.versions.map((version) => ({
              id: version.id,
              version: version.version,
            }))}
          />
          <DeleteStrategyButton
            strategyId={strategy.id}
            name={t(strategy.name)}
            redirectTo="/strategies"
          />
        </div>
      </header>

      {latestVersion ? (
        <section className="mt-4 rounded-xl border border-accent/25 bg-accent/[0.04] px-4 py-3.5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-accent">
                {t("Usar en MetaTrader 5")}
              </p>
              <p className="mt-1 max-w-2xl text-[11.5px] leading-relaxed text-muted">
                {t(
                  "Copia el EA en tu MetaTrader 5 y lo compila. Aparecerá en el Navegador, dentro de Expert Advisors → Oryon.",
                )}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <InstallInMt5Button
                strategyId={strategy.id}
                versionId={latestVersion.id}
                timeframe={requestedTimeframe}
              />
              <a
                href={`/api/strategies/${strategy.id}/export?version=${latestVersion.id}&format=mq5`}
                className="rounded-full border border-line bg-surface px-4 py-1.5 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
              >
                {t("Descargar .mq5")}
              </a>
            </div>
          </div>
        </section>
      ) : null}

      <dl className="mt-5 grid grid-cols-2 gap-x-8 gap-y-3 font-mono text-[10px] uppercase tracking-[0.14em] text-muted sm:grid-cols-4">
        <div>
          <dt className="text-muted/60">{t("versiones")}</dt>
          <dd className="mt-1 text-[13px] tracking-normal text-ink/85">
            {strategy.versionCount}
          </dd>
        </div>
        <div>
          <dt className="text-muted/60">{t("ejecuciones")}</dt>
          <dd className="mt-1 text-[13px] tracking-normal text-ink/85">
            {totalRuns}
          </dd>
        </div>
        <div>
          <dt className="text-muted/60">{t("creada")}</dt>
          <dd className="mt-1 text-[12px] tracking-normal text-ink/85">
            {formatDate(strategy.createdAt)}
          </dd>
        </div>
        <div>
          <dt className="text-muted/60">{t("actualizada")}</dt>
          <dd className="mt-1 text-[12px] tracking-normal text-ink/85">
            {formatDate(strategy.updatedAt)}
          </dd>
        </div>
      </dl>

      {process.env.ORYON_DESKTOP_AUTOLOGIN === "true" ? (
        <p className="mt-6 rounded-xl border border-line bg-surface px-4 py-3 text-[11.5px] leading-relaxed text-muted">
          {t(
            "Para publicar esta estrategia en la biblioteca pública, hazlo desde oryonai.es. En la app puedes explorar y clonar las estrategias públicas.",
          )}
        </p>
      ) : (
        <PublicLibraryPanel
          strategyId={strategy.id}
          strategyName={strategy.name}
          strategyDescription={strategy.description}
          versions={strategy.versions.map((version) => ({
            id: version.id,
            version: version.version,
          }))}
        />
      )}

      <h2 className="mt-10 font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
        {t("Historial de versiones")}
      </h2>

      <div className="mt-4 flex flex-col gap-3">
        {versions.map((version) => {
          const run = version.latestRun;

          return (
            <article
              key={version.id}
              className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface"
            >
              <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line/70 px-5 py-3.5">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="rounded-full border border-line bg-surface-2 px-2.5 py-0.5 font-mono text-[10px] tracking-[0.12em] text-ink/80">
                    {t("v")}{version.version}
                  </span>
                  <span className="font-mono text-[10px] text-muted">
                    {formatDateTime(version.createdAt)}
                  </span>
                  {version.createdBy === "preset" && (
                    <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-accent-2">
                      {t("ejemplo")}
                    </span>
                  )}
                </div>
                <Link
                  href={`/lab?v=${version.id}`}
                  className="text-[12px] text-accent transition hover:underline"
                >
                  {t("abrir en el laboratorio →")}
                </Link>
              </header>

              {version.message && (
                <p className="border-b border-line/60 px-5 py-3 text-[12px] italic leading-[1.7] text-muted">
                  «{version.message}»
                </p>
              )}

              {version.changes.length > 0 && (
                <details className="border-b border-line/60 px-5 py-3">
                  <summary className="cursor-pointer font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70 marker:content-none">
                    {t("Cambios frente a la versión anterior")} ·{" "}
                    {version.changes.length}
                  </summary>
                  <ul className="mt-2 max-h-64 space-y-1 overflow-auto pr-1">
                    {version.changes.map((change) => (
                      <li
                        key={change.field}
                        className="grid gap-0.5 text-[10.5px] leading-relaxed text-muted sm:grid-cols-[minmax(0,1fr)_auto]"
                      >
                        <span className="text-ink/80">{t(change.label)}</span>
                        <span className="font-mono text-[9.5px] text-muted/70">
                          {change.before} → {change.after}
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              )}

              <div className="px-5 py-3.5">
                {run ? (
                  <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2 font-mono text-[11px]">
                    <span
                      className={
                        run.netProfitPct >= 0 ? "text-up" : "text-down"
                      }
                    >
                      {formatPct(run.netProfitPct)}
                    </span>
                    <span className="text-muted">
                      {t("dd")} {formatNumber(run.maxDrawdownPct)}%
                    </span>
                    <span className="text-muted">
                      {run.totalTrades}{" "}
                      {run.totalTrades === 1 ? t("operación") : t("operaciones")}
                    </span>
                    <span className="text-muted">
                      {displaySymbol(run.symbol)} · {run.timeframe}
                    </span>
                    <span className="text-muted">
                      {run.dataSource === "real" ? run.provider : t("sintéticos")}
                    </span>
                    <span className="text-muted/70">
                      {version.runCount}{" "}
                      {version.runCount === 1 ? t("ejecución") : t("ejecuciones")}
                    </span>
                    <span className="ml-auto text-muted/70">
                      {formatDateTime(run.startedAt)}
                    </span>
                  </div>
                ) : (
                  <p className="text-[11px] text-muted/70">
                    {t("Sin ejecuciones registradas en esta versión.")}
                  </p>
                )}

                <TesterPanel
                  strategyId={strategy.id}
                  versionId={version.id}
                  defaultSymbol={strategy.symbol}
                  defaultTimeframe={requestedTimeframe}
                  tester={version.tester}
                />
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}

function DetailSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="h-4 w-24 animate-pulse rounded bg-surface-2" />
      <div className="h-24 animate-pulse rounded-xl border border-line bg-surface-2/60" />
      <div className="h-20 animate-pulse rounded-xl border border-line bg-surface-2/60" />
      <div className="h-20 animate-pulse rounded-xl border border-line bg-surface-2/60" />
    </div>
  );
}
