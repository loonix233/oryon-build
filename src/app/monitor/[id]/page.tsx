import Link from "next/link";
import { notFound } from "next/navigation";
import { MonitorActions } from "@/components/MonitorActions";
import { Nav } from "@/components/Nav";
import { RenameBotButton } from "@/components/RenameBotButton";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { formatDateTime, formatNumber, formatPct } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { ensureTradingFeatureSchema } from "@/lib/persistence/feature-schema";

export const instant = false;

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Monitor") };
}

function readMetrics(value: unknown): Record<string, number | null> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: Record<string, number | null> = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (typeof raw === "number" && Number.isFinite(raw)) out[key] = raw;
    else if (raw === null) out[key] = null;
  }
  return out;
}

function runClass(status: string): string {
  if (status === "alert" || status === "error") return "text-down";
  return "text-up";
}

export default async function MonitorDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const t = await getT();
  const user = await requireUser();
  await ensureTradingFeatureSchema();
  const { id } = await params;

  const monitor = await prisma.strategyMonitor.findFirst({
    where: { id, userId: user.id },
    include: {
      strategy: { select: { id: true, name: true } },
      version: { select: { version: true } },
      runs: { orderBy: { startedAt: "desc" }, take: 50 },
    },
  });

  if (!monitor) notFound();

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-12">
        <Link
          href="/monitor"
          className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted transition hover:text-accent"
        >
          {t("← monitor")}
        </Link>

        <header className="mt-5 flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-muted">
              {t(monitor.strategy.name)} · v{monitor.version.version} ·{" "}
              {monitor.frequency === "weekly" ? t("semanal") : t("diaria")}
            </p>
            <h1 className="mt-2 flex flex-wrap items-center gap-2 font-display text-[36px] leading-none tracking-tight text-ink">
              {t(monitor.name || monitor.strategy.name)}
              <RenameBotButton
                kind="monitor"
                target={monitor.id}
                currentName={monitor.name || monitor.strategy.name}
                compact
              />
            </h1>
            <p className="mt-3 max-w-2xl text-[13px] leading-[1.8] text-muted">
              {t(
                "Historial de comprobaciones automáticas. El régimen se calcula con la muestra actual, no con datos futuros.",
              )}
            </p>
          </div>
          <MonitorActions id={monitor.id} enabled={monitor.enabled} />
        </header>

        <dl className="mt-5 grid grid-cols-2 gap-x-8 gap-y-3 font-mono text-[10px] uppercase tracking-[0.14em] text-muted sm:grid-cols-4">
          <div>
            <dt className="text-muted/60">{t("estado")}</dt>
            <dd className="mt-1 text-[13px] tracking-normal text-ink/85">
              {t(monitor.lastStatus)}
            </dd>
          </div>
          <div>
            <dt className="text-muted/60">{t("última")}</dt>
            <dd className="mt-1 text-[12px] tracking-normal text-ink/85">
              {monitor.lastRunAt ? formatDateTime(monitor.lastRunAt) : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-muted/60">{t("próxima")}</dt>
            <dd className="mt-1 text-[12px] tracking-normal text-ink/85">
              {monitor.nextRunAt ? formatDateTime(monitor.nextRunAt) : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-muted/60">{t("régimen")}</dt>
            <dd className="mt-1 text-[12px] tracking-normal text-ink/85">
              {monitor.lastRegime ? t(monitor.lastRegime) : "—"}
            </dd>
          </div>
        </dl>

        <section className="mt-6 rounded-xl border border-line bg-surface p-5">
          <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            {t("Umbrales")}
          </h2>
          <div className="mt-3 flex flex-wrap gap-x-8 gap-y-2 font-mono text-[11px] text-muted">
            <span>
              {t("régimen")}:{" "}
              <strong className="text-ink/85">
                {monitor.alertOnRegimeChange ? t("sí") : t("no")}
              </strong>
            </span>
            <span>
              {t("drawdown")}:{" "}
              <strong className="text-ink/85">
                {monitor.maxDrawdownPct > 0
                  ? `${monitor.maxDrawdownPct}%`
                  : t("sin umbral")}
              </strong>
            </span>
            <span>
              {t("retorno mínimo")}:{" "}
              <strong className="text-ink/85">
                {monitor.minNetProfitPct !== null
                  ? `${monitor.minNetProfitPct}%`
                  : t("sin umbral")}
              </strong>
            </span>
            <span>
              {t("acierto mínimo")}:{" "}
              <strong className="text-ink/85">
                {monitor.minWinRatePct !== null
                  ? `${monitor.minWinRatePct}%`
                  : t("sin umbral")}
              </strong>
            </span>
            <span>
              {t("datos")}:{" "}
              <strong className="text-ink/85">
                {monitor.dataSource === "synthetic"
                  ? t("sintéticos")
                  : t("reales")}
              </strong>
            </span>
          </div>
        </section>

        <h2 className="mt-8 font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
          {t("Historial")}
        </h2>

        {monitor.runs.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-line bg-surface px-6 py-10 text-center text-[12px] text-muted">
            {t("Todavía no hay comprobaciones. Usa «Comprobar ahora».")}
          </p>
        ) : (
          <div className="mt-3 flex flex-col gap-2">
            {monitor.runs.map((run) => {
              const metrics = readMetrics(run.metrics);
              return (
                <article
                  key={run.id}
                  className="rounded-xl border border-line bg-surface px-4 py-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className={`font-mono text-[10px] uppercase tracking-[0.12em] ${runClass(run.status)}`}>
                        {t(run.status)}
                      </span>
                      <span className="font-mono text-[10px] text-muted/60">
                        {formatDateTime(run.startedAt)}
                      </span>
                      {run.regimeChanged && (
                        <span className="rounded-full border border-down/30 bg-down/5 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-down">
                          {t("cambio de régimen")}
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-[10px] text-muted">
                      {t(run.regime || "—")}
                      {run.previousRegime
                        ? ` · ${t("antes")} ${t(run.previousRegime)}`
                        : ""}
                    </span>
                  </div>
                  <p className="mt-2 text-[12px] leading-relaxed text-muted">
                    {t(run.summary)}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 font-mono text-[10px] text-muted/70">
                    <span>
                      {t("retorno")}{" "}
                      {metrics.netProfitPct !== undefined
                        ? formatPct(metrics.netProfitPct ?? 0)
                        : "—"}
                    </span>
                    <span>
                      {t("dd")}{" "}
                      {metrics.maxDrawdownPct !== undefined
                        ? `${formatNumber(metrics.maxDrawdownPct ?? 0)}%`
                        : "—"}
                    </span>
                    <span>
                      {t("acierto")}{" "}
                      {metrics.winRatePct !== undefined
                        ? `${formatNumber(metrics.winRatePct ?? 0)}%`
                        : "—"}
                    </span>
                    <span>
                      {metrics.totalTrades !== undefined
                        ? `${Math.trunc(metrics.totalTrades ?? 0)} ${t("operaciones")}`
                        : "—"}
                    </span>
                    <span>
                      {run.dataSource || "—"} · {run.provider || "—"} ·{" "}
                      {run.bars} {t("velas")}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </>
  );
}
