import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DeploymentMonitor, type DeploymentView } from "@/components/DeploymentMonitor";
import { Nav } from "@/components/Nav";
import { RenameBotButton } from "@/components/RenameBotButton";
import { requireUser } from "@/lib/auth/session";
import { ensureRuntime } from "@/lib/live/runtime";
import { getLiveDeployment } from "@/lib/persistence/live";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Despliegue") };
}

export default function DeploymentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <>
      <Nav />

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-12">
        <Suspense fallback={<MonitorSkeleton />}>
          <Detail params={params} />
        </Suspense>
      </main>
    </>
  );
}

async function Detail({ params }: { params: Promise<{ id: string }> }) {
  const t = await getT();
  const user = await requireUser();
  const { id } = await params;
  await ensureRuntime();
  const deployment = await getLiveDeployment(user.id, id);

  if (!deployment) notFound();

  const initial = JSON.parse(JSON.stringify(deployment)) as DeploymentView;
  const sizingText =
    deployment.sizingMode === "fixedLots"
      ? `${deployment.fixedLots} ${t("lotes")}`
      : deployment.sizingMode === "fixedAmount"
        ? `${deployment.fixedAmount} ${t("Importe")}`
        : `${deployment.riskPct}%`;

  return (
    <>
      <Link
        href="/operar"
        className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted transition hover:text-accent"
      >
        {t("← operar")}
      </Link>

      <header className="mt-5 flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-muted">
            {deployment.mode === "live"
              ? deployment.allowReal
                ? t("órdenes reales")
                : t("cuenta demo")
              : t("simulación")}{" "}
            · {deployment.symbol} · {deployment.timeframe}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <h1 className="font-display text-[34px] leading-none tracking-tight text-ink">
              {t(deployment.botName || deployment.strategyName)}
            </h1>
            <RenameBotButton
              kind="deployment"
              target={deployment.id}
              currentName={deployment.botName || deployment.strategyName}
            />
          </div>
          {deployment.botName ? (
            <p className="mt-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
              {t("Estrategia")} · {t(deployment.strategyName)}
            </p>
          ) : null}
          {deployment.description ? (
            <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-muted">
              {deployment.description}
            </p>
          ) : null}
          <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
            {t("versión v")}{deployment.version} {t("· magic")} {deployment.magic} {t("· riesgo")}{" "}
            {sizingText} · {deployment.maxOpenPositions} pos.
            {deployment.closeAtR > 0 ? ` · ${deployment.closeAtR}x` : ""}{" "}
            {deployment.stopLossX > 0 ? ` · SL ${deployment.stopLossX}x` : ""}{" "}
            {t("· límite diario")}{" "}
            {deployment.maxDailyLossPct > 0
              ? `${deployment.maxDailyLossPct}%`
              : t("sin límite")}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-start gap-2">
          <Link
            href={`/strategies/${deployment.strategyId}`}
            className="rounded-full border border-line bg-surface px-4 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
          >
            {t("Ver estrategia")}
          </Link>
          <Link
            href={`/lab?v=${deployment.versionId}`}
            className="rounded-full border border-line bg-surface px-4 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
          >
            {t("Abrir en el laboratorio")}
          </Link>
          <Link
            href={`/strategies/${deployment.strategyId}?timeframe=${deployment.timeframe}`}
            className="rounded-full border border-line bg-surface px-4 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
          >
            {t("Strategy Tester · MT5")}
          </Link>
          <Link
            href={`/ejecucion?deployment=${deployment.id}`}
            className="rounded-full border border-line bg-surface px-4 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
          >
            {t("Calidad de ejecución")}
          </Link>
          <Link
            href={`/diario?deployment=${deployment.id}&symbol=${deployment.symbol}&strategy=${deployment.strategyId}`}
            className="rounded-full border border-line bg-surface px-4 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
          >
            {t("Añadir al diario")}
          </Link>
        </div>
      </header>

      <div className="mt-6">
        <DeploymentMonitor initial={initial} />
      </div>
    </>
  );
}

function MonitorSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="h-4 w-24 animate-pulse rounded bg-surface-2" />
      <div className="h-24 animate-pulse rounded-xl border border-line bg-surface-2/60" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <div
            key={index}
            className="h-24 animate-pulse rounded-xl border border-line bg-surface-2/60"
          />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-xl border border-line bg-surface-2/60" />
    </div>
  );
}
