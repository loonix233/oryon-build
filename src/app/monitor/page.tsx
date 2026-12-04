import Link from "next/link";
import { Suspense } from "react";
import { MonitorActions } from "@/components/MonitorActions";
import { AutoRefresh } from "@/components/AutoRefresh";
import { MonitorForm, type MonitorStrategyOption } from "@/components/MonitorForm";
import { Nav } from "@/components/Nav";
import { PageHelp } from "@/components/PageHelp";
import { planGate } from "@/components/PlanGate";
import { RenameBotButton } from "@/components/RenameBotButton";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { formatDateTime, formatNumber, formatPct } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { ensureTradingFeatureSchema } from "@/lib/persistence/feature-schema";
import { getPortfolioCandidates } from "@/lib/persistence/queries";

export const instant = false;

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Monitor de estrategias") };
}

function statusClass(status: string): string {
  if (status === "alert") return "border-down/40 bg-down/10 text-down";
  if (status === "error") return "border-down/40 bg-down/10 text-down";
  if (status === "ok") return "border-up/40 bg-up/10 text-up";
  return "border-line bg-surface-2 text-muted";
}

function statusLabel(status: string): string {
  if (status === "alert") return "alerta";
  if (status === "error") return "error";
  if (status === "ok") return "ok";
  return "pendiente";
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

function scheduleLabel(frequency: string, hourUtc: number, weekday: number): string {
  const hour = `${String(hourUtc).padStart(2, "0")}:00 UTC`;
  if (frequency !== "weekly") return `cada día · ${hour}`;
  const days = ["", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
  return `cada ${days[weekday] ?? "lunes"} · ${hour}`;
}

export default async function MonitorPage({
  searchParams,
}: {
  searchParams: Promise<{ strategy?: string }>;
}) {
  const t = await getT();
  const query = await searchParams;
  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-12">
        <header className="mb-8 flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
              <span className="h-px w-6 bg-accent/40" />
              {t("monitor")}
            </p>
            <h1 className="mt-3 font-display text-[38px] leading-none tracking-tight text-ink">
              {t("Vigila el régimen, no la pantalla")}
            </h1>
            <p className="mt-3 max-w-2xl text-[13px] leading-[1.8] text-muted">
              {t(
                "Programa una comprobación diaria o semanal. Oryon vuelve a ejecutar la estrategia, mide el régimen de mercado y te avisa si cambia o si cruza tus umbrales.",
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 self-start sm:self-auto">
            <Link
              href="/alertas"
              className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90"
            >
              {t("Alertas de precio")}
            </Link>
            <Link
              href="/strategies"
              className="rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
            >
              {t("Ir a la biblioteca")}
            </Link>
          </div>
        </header>

        <PageHelp
          title={t("Qué vigila el monitor")}
          intro={t(
            "No promete que la estrategia siga funcionando. Compara la foto de hoy con la anterior y te dice si el contexto cambió lo suficiente como para revisarla.",
          )}
          items={[
            {
              title: t("Régimen"),
              body: t(
                "Dirección dominante y volatilidad relativa. Un cambio de régimen no invalida una estrategia, pero sí merece una revisión.",
              ),
            },
            {
              title: t("Métricas"),
              body: t(
                "Retorno, drawdown, acierto y número de operaciones de la muestra actual. Los umbrales son tuyos.",
              ),
            },
            {
              title: t("Avisos"),
              body: t(
                "Se envían por los canales de «Cuenta». También quedan en el historial del monitor.",
              ),
            },
            {
              title: t("Manual"),
              body: t(
                "Puedes ejecutar una comprobación en cualquier momento sin esperar al cron.",
              ),
            },
          ]}
          note={t(
            "El cron de Vercel ejecuta los monitores vencidos una vez al día. En local puedes usar «Comprobar ahora».",
          )}
        />

        <Suspense fallback={<MonitorSkeleton />}>
          <MonitorContent defaultStrategyId={query.strategy} />
        </Suspense>
      </main>
    </>
  );
}

async function MonitorContent({
  defaultStrategyId,
}: {
  defaultStrategyId?: string;
}) {
  const t = await getT();
  const user = await requireUser();
  const gate = await planGate(user.id, "monitors");
  if (gate) return gate;
  await ensureTradingFeatureSchema();

  const [monitors, candidates] = await Promise.all([
    prisma.strategyMonitor.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: {
        strategy: { select: { name: true } },
        version: { select: { version: true } },
        runs: { orderBy: { startedAt: "desc" }, take: 3 },
      },
    }),
    getPortfolioCandidates(user.id),
  ]);

  const strategies: MonitorStrategyOption[] = candidates.map((strategy) => ({
    id: strategy.id,
    name: strategy.name,
    versions: strategy.versions.map((version) => ({
      id: version.id,
      version: version.version,
    })),
  }));

  return (
    <>
      <div className="mt-8">
        <MonitorForm
          strategies={strategies}
          defaultStrategyId={defaultStrategyId}
        />
      </div>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
          {t("Monitores activos")}
        </h2>
        <AutoRefresh
          title={t("Los monitores se actualizan solos cada 30 segundos")}
        />
      </div>

      {monitors.length === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed border-line bg-surface px-6 py-10 text-center text-[12px] leading-relaxed text-muted">
          {t("Todavía no vigilas ninguna estrategia.")}
        </p>
      ) : (
        <div className="mt-4 grid gap-4">
          {monitors.map((monitor) => {
            const metrics = readMetrics(monitor.lastMetrics);
            return (
              <article
                key={monitor.id}
                className="card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface"
              >
                <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line/70 px-5 py-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/monitor/${monitor.id}`}
                        className="font-display text-[24px] leading-tight text-ink transition hover:text-accent"
                      >
                        {t(monitor.name || monitor.strategy.name)}
                      </Link>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.14em] ${statusClass(monitor.lastStatus)}`}
                      >
                        {statusLabel(monitor.lastStatus)}
                      </span>
                      {!monitor.enabled && (
                        <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted/60">
                          {t("pausado")}
                        </span>
                      )}
                      <RenameBotButton
                        kind="monitor"
                        target={monitor.id}
                        currentName={monitor.name || monitor.strategy.name}
                        compact
                      />
                    </div>
                    <p className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                      {t(monitor.strategy.name)} · v{monitor.version.version} ·{" "}
                      {scheduleLabel(
                        monitor.frequency,
                        monitor.hourUtc,
                        monitor.weekday,
                      )}
                    </p>
                  </div>
                  <MonitorActions id={monitor.id} enabled={monitor.enabled} />
                </header>

                <div className="grid gap-4 px-5 py-4 md:grid-cols-[1.2fr_1fr]">
                  <div>
                    <p className="text-[12px] leading-relaxed text-muted">
                      {monitor.lastMessage
                        ? t(monitor.lastMessage)
                        : t(
                            "Aún no se ha ejecutado. Puedes lanzar la primera comprobación ahora.",
                          )}
                    </p>
                    <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 font-mono text-[10px] sm:grid-cols-4">
                      <div>
                        <dt className="text-muted/60">{t("última")}</dt>
                        <dd className="mt-0.5 text-[11px] text-ink/85">
                          {monitor.lastRunAt
                            ? formatDateTime(monitor.lastRunAt)
                            : "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted/60">{t("próxima")}</dt>
                        <dd className="mt-0.5 text-[11px] text-ink/85">
                          {monitor.nextRunAt
                            ? formatDateTime(monitor.nextRunAt)
                            : "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted/60">{t("régimen")}</dt>
                        <dd className="mt-0.5 text-[11px] text-ink/85">
                          {monitor.lastRegime
                            ? t(monitor.lastRegime.replace(":", " · "))
                            : "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted/60">{t("datos")}</dt>
                        <dd className="mt-0.5 text-[11px] text-ink/85">
                          {monitor.dataSource === "synthetic"
                            ? t("sintéticos")
                            : t("reales")}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-lg border border-line/70 bg-surface-2/40 p-3 font-mono text-[10px]">
                    <div>
                      <p className="text-muted/60">{t("retorno")}</p>
                      <p
                        className={`mt-0.5 text-[12px] ${
                          (metrics.netProfitPct ?? 0) >= 0
                            ? "text-up"
                            : "text-down"
                        }`}
                      >
                        {metrics.netProfitPct !== undefined
                          ? formatPct(metrics.netProfitPct ?? 0)
                          : "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted/60">{t("drawdown")}</p>
                      <p className="mt-0.5 text-[12px] text-ink/85">
                        {metrics.maxDrawdownPct !== undefined
                          ? `${formatNumber(metrics.maxDrawdownPct ?? 0)}%`
                          : "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted/60">{t("operaciones")}</p>
                      <p className="mt-0.5 text-[12px] text-ink/85">
                        {metrics.totalTrades !== undefined
                          ? Math.trunc(metrics.totalTrades ?? 0)
                          : "—"}
                      </p>
                    </div>
                  </div>
                </div>

                {monitor.runs.length > 0 && (
                  <div className="border-t border-line/70 px-5 py-3">
                    <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted/60">
                      {t("últimas comprobaciones")}
                    </p>
                    <ul className="mt-2 space-y-1.5">
                      {monitor.runs.map((run) => (
                        <li
                          key={run.id}
                          className="flex flex-wrap items-center justify-between gap-2 text-[10.5px]"
                        >
                          <span className="font-mono text-muted/60">
                            {formatDateTime(run.startedAt)}
                          </span>
                          <span
                            className={
                              run.status === "alert" || run.status === "error"
                                ? "text-down"
                                : "text-up"
                            }
                          >
                            {statusLabel(run.status)} · {t(run.regime || "—")}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-right text-muted">
                            {t(run.summary)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}

function MonitorSkeleton() {
  return (
    <div className="mt-8 flex flex-col gap-4">
      <div className="h-64 animate-pulse rounded-xl border border-line bg-surface-2/60" />
      <div className="h-48 animate-pulse rounded-xl border border-line bg-surface-2/60" />
    </div>
  );
}
