import Link from "next/link";
import { EquityChart } from "@/components/EquityChart";
import { Nav } from "@/components/Nav";
import { PageHelp } from "@/components/PageHelp";
import { requireUser } from "@/lib/auth/session";
import { getExecutionReport } from "@/lib/execution/report";
import { formatDateTime, formatNumber, formatPct } from "@/lib/format";
import { getT } from "@/lib/i18n/server";

// El informe ejecuta una simulación del periodo real: no prioriza navegación
// instantánea.
export const instant = false;

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Calidad de ejecución") };
}

function sessionLabel(session: string, t: (key: string) => string): string {
  if (session === "24/7") return "24/7";
  if (session === "asia") return t("Asia");
  if (session === "londres") return t("Londres");
  if (session === "nueva york") return t("Nueva York");
  if (session === "solapamiento") return t("Solapamiento");
  return t("Fuera de sesión");
}

function statusLabel(status: string, t: (key: string) => string): string {
  if (status === "running") return t("activo");
  if (status === "error") return t("error");
  return t("parado");
}

function actionLabel(action: string, t: (key: string) => string): string {
  return action === "open" ? t("entrada") : t("salida");
}

function sideLabel(side: string, t: (key: string) => string): string {
  if (side === "long") return t("largo");
  if (side === "short") return t("corto");
  return "";
}

export default async function ExecutionPage({
  searchParams,
}: {
  searchParams: Promise<{ deployment?: string | string[] }>;
}) {
  const t = await getT();
  const user = await requireUser();
  const params = await searchParams;
  const requested =
    typeof params.deployment === "string" ? params.deployment : undefined;
  const report = await getExecutionReport(user.id, requested);
  const selected = report.selected;
  const summary = selected?.summary ?? report.globalSummary;
  const comparison = selected?.comparison ?? null;

  return (
    <>
      <Nav />

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-12">
        <header className="mb-8 flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
              <span className="h-px w-6 bg-accent/40" />
              {t("ejecución")}
            </p>
            <h1 className="mt-3 font-display text-[38px] leading-none tracking-tight text-ink">
              {t("Calidad de ejecución")}
            </h1>
            <p className="mt-3 max-w-2xl text-[13px] leading-[1.8] text-muted">
              {t(
                "Lo que pasó de verdad al enviar órdenes: slippage, spread por sesión, latencia, fill rate y rechazos. Después compara la curva real con la simulada para ver si el backtest sigue siendo útil.",
              )}
            </p>
          </div>
          <Link
            href="/operar"
            className="self-start rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent sm:self-auto"
          >
            {t("Ir a Despliegues")}
          </Link>
        </header>

        <PageHelp
          title={t("Un backtest no ejecuta órdenes")}
          intro={t(
            "El motor simulado asume que entras al cierre y sales al precio teórico. El bróker añade spread, deslizamiento, latencia y rechazos. Esta pantalla mide esa diferencia con las órdenes reales y avisa cuando la curva se separa.",
          )}
          items={[
            {
              title: t("Slippage"),
              body: t(
                "Diferencia entre el tick que veía Oryon antes de enviar y el precio de fill. Positivo significa que el fill fue peor.",
              ),
            },
            {
              title: t("Fill rate y rechazos"),
              body: t(
                "Se guardan también las órdenes rechazadas para que el porcentaje de fills no esté inflado.",
              ),
            },
            {
              title: t("Spread por sesión"),
              body: t(
                "Asia, Londres, Nueva York, solapamiento o fuera de sesión. Un spread que se dispara en una franja explica peores fills.",
              ),
            },
            {
              title: t("Divergencia real vs simulada"),
              body: t(
                "La simulación se normaliza al inicio del tramo real. Si la curva real se separa demasiado, el aviso aparece en rojo.",
              ),
            },
          ]}
          note={t(
            "La comparación es una referencia, no una auditoría exacta: el bot real puede empezar con una posición abierta y la simulación arranca plana. Cuanto más larga la muestra, más fiable.",
          )}
        />

        <form
          method="get"
          className="mt-5 flex flex-wrap items-end gap-3 rounded-xl border border-line bg-surface p-4"
        >
          <label className="flex min-w-[240px] flex-1 flex-col gap-1.5">
            <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
              {t("despliegue")}
            </span>
            <select
              name="deployment"
              defaultValue={selected?.id ?? ""}
              className="rounded-lg border border-line bg-paper px-3 py-2 text-[12px] text-ink outline-none focus:border-accent/50"
            >
              <option value="">{t("Todos los despliegues live")}</option>
              {report.deployments.map((deployment) => (
                <option key={deployment.id} value={deployment.id}>
                  {deployment.strategyName} · {deployment.symbol} · v
                  {deployment.version}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90"
          >
            {t("Ver informe")}
          </button>
          {selected && (
            <Link
              href="/ejecucion"
              className="rounded-full border border-line px-4 py-2 text-[11px] text-muted transition hover:text-ink"
            >
              {t("Quitar filtro")}
            </Link>
          )}
        </form>

        {report.warnings.length > 0 && (
          <div className="mt-4 rounded-xl border border-accent-2/30 bg-accent-2/[0.05] px-4 py-3 text-[11.5px] leading-relaxed text-accent-2">
            <ul className="space-y-1">
              {report.warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </div>
        )}

        <section className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Metric
            label={t("Fill rate")}
            value={`${formatNumber(summary.fillRatePct, 1)}%`}
            hint={`${summary.fills}/${summary.attempts} ${t("órdenes")}`}
            tone={summary.attempts === 0 ? undefined : summary.fillRatePct >= 95 ? "up" : "down"}
          />
          <Metric
            label={t("Slippage medio")}
            value={
              summary.avgSlippagePct === null
                ? "—"
                : formatPct(summary.avgSlippagePct)
            }
            hint={`${t("p95")} ${summary.p95SlippagePct === null ? "—" : formatPct(summary.p95SlippagePct)}`}
            tone={
              summary.avgSlippagePct === null
                ? undefined
                : summary.avgSlippagePct > 0
                  ? "down"
                  : "up"
            }
          />
          <Metric
            label={t("Latencia mediana")}
            value={
              summary.medianLatencyMs === null
                ? "—"
                : `${formatNumber(summary.medianLatencyMs, 0)} ms`
            }
            hint={`${t("p95")} ${summary.p95LatencyMs === null ? "—" : `${formatNumber(summary.p95LatencyMs, 0)} ms`}`}
          />
          <Metric
            label={t("Spread medio")}
            value={
              summary.avgSpreadPct === null
                ? "—"
                : `${formatNumber(summary.avgSpreadPct, 4)}%`
            }
            hint={`${summary.rejects} ${t("rechazos")}`}
            tone={summary.rejects > 0 ? "down" : undefined}
          />
        </section>

        {report.deployments.length > 0 && (
          <section className="card-shadow-sm mt-4 overflow-hidden rounded-xl border border-line bg-surface">
            <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/70 px-5 py-3.5">
              <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
                {t("Despliegues live")}
              </h2>
              <span className="font-mono text-[10px] text-muted/60">
                {report.deployments.length} {t("despliegues")}
              </span>
            </header>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-[11px]">
                <thead className="bg-surface-2/60 font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
                  <tr>
                    <th className="px-4 py-2.5 font-normal">{t("Estrategia")}</th>
                    <th className="px-4 py-2.5 font-normal">{t("Símbolo")}</th>
                    <th className="px-4 py-2.5 font-normal">{t("Estado")}</th>
                    <th className="px-4 py-2.5 text-right font-normal">{t("Fill")}</th>
                    <th className="px-4 py-2.5 text-right font-normal">{t("Slippage")}</th>
                    <th className="px-4 py-2.5 text-right font-normal">{t("Latencia")}</th>
                    <th className="px-4 py-2.5 text-right font-normal">{t("Spread")}</th>
                    <th className="px-4 py-2.5 text-right font-normal">{t("Rechazos")}</th>
                    <th className="px-4 py-2.5 text-right font-normal">{t("Última")}</th>
                    <th className="px-4 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60 font-mono">
                  {report.deployments.map((deployment) => (
                    <tr key={deployment.id}>
                      <td className="max-w-[200px] truncate px-4 py-2.5 text-ink/85">
                        {t(deployment.strategyName)}{" "}
                        <span className="text-muted/60">v{deployment.version}</span>
                      </td>
                      <td className="px-4 py-2.5 text-ink/80">
                        {deployment.symbol}{" "}
                        <span className="text-muted/60">
                          {deployment.timeframe}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-muted">
                        {statusLabel(deployment.status, t)}
                      </td>
                      <td className="px-4 py-2.5 text-right text-ink/80">
                        {deployment.attempts === 0
                          ? "—"
                          : `${formatNumber(deployment.fillRatePct, 1)}%`}
                      </td>
                      <td className="px-4 py-2.5 text-right text-muted">
                        {deployment.avgSlippagePct === null
                          ? "—"
                          : formatPct(deployment.avgSlippagePct)}
                      </td>
                      <td className="px-4 py-2.5 text-right text-muted">
                        {deployment.avgLatencyMs === null
                          ? "—"
                          : `${formatNumber(deployment.avgLatencyMs, 0)} ms`}
                      </td>
                      <td className="px-4 py-2.5 text-right text-muted">
                        {deployment.avgSpreadPct === null
                          ? "—"
                          : `${formatNumber(deployment.avgSpreadPct, 4)}%`}
                      </td>
                      <td
                        className={`px-4 py-2.5 text-right ${
                          deployment.rejects > 0 ? "text-down" : "text-muted"
                        }`}
                      >
                        {deployment.rejects}
                      </td>
                      <td className="px-4 py-2.5 text-right text-muted/70">
                        {deployment.lastAt
                          ? formatDateTime(deployment.lastAt)
                          : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Link
                          href={`/ejecucion?deployment=${deployment.id}`}
                          className="text-accent hover:underline"
                        >
                          {t("ver")}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {selected && (
          <>
            <section className="mt-4 flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3">
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted/70">
                  {t("detalle del despliegue")}
                </p>
                <h2 className="mt-1 font-display text-[28px] tracking-tight text-ink">
                  {t(selected.strategyName)}{" "}
                  <span className="font-mono text-[12px] text-muted">
                    v{selected.version} · {selected.symbol} · {selected.timeframe}
                  </span>
                </h2>
              </div>
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                {selected.summary.attempts} {t("órdenes")}
              </span>
            </section>

            {comparison ? (
              <>
                <div className="mt-4">
                  <EquityChart
                    points={comparison.real}
                    initialEquity={comparison.initialEquity}
                    benchmark={comparison.simulated}
                    seriesLabel="real"
                    benchmarkLabel="simulada"
                    title="Real vs simulada"
                  />
                </div>

                <section className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <Metric
                    label={t("Retorno real")}
                    value={formatPct(comparison.realReturnPct)}
                    tone={comparison.realReturnPct >= 0 ? "up" : "down"}
                  />
                  <Metric
                    label={t("Retorno simulado")}
                    value={formatPct(comparison.simulatedReturnPct)}
                    tone={comparison.simulatedReturnPct >= 0 ? "up" : "down"}
                  />
                  <Metric
                    label={t("Gap final")}
                    value={`${formatNumber(comparison.finalGapPct, 1)} pts`}
                    tone={Math.abs(comparison.finalGapPct) >= 10 ? "down" : undefined}
                  />
                  <Metric
                    label={t("Gap máximo")}
                    value={`${formatNumber(comparison.maxGapPct, 1)} pts`}
                    tone={comparison.maxGapPct >= 10 ? "down" : undefined}
                  />
                  <Metric
                    label={t("Gap medio")}
                    value={`${formatNumber(comparison.avgGapPct, 1)} pts`}
                  />
                </section>

                <p className="mt-2 font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted/60">
                  {t("simulación")}: {comparison.source} ·{" "}
                  {formatDateTime(new Date(comparison.startTime))} →{" "}
                  {formatDateTime(new Date(comparison.endTime))}
                </p>

                {selected.comparisonNote && (
                  <p className="mt-2 text-[11px] leading-relaxed text-muted">
                    {selected.comparisonNote}
                  </p>
                )}

                {comparison.warning && (
                  <div className="mt-3 rounded-xl border border-down/30 bg-down/[0.05] px-4 py-3 text-[12px] leading-relaxed text-down">
                    {comparison.warning}
                  </div>
                )}
              </>
            ) : (
              <div className="mt-4 rounded-xl border border-dashed border-line bg-surface px-5 py-6 text-[12px] leading-relaxed text-muted">
                {selected.comparisonNote ??
                  t("No hay una simulación comparable para este despliegue.")}
              </div>
            )}

            <SessionTable summary={selected.summary} t={t} />

            <section className="card-shadow-sm mt-4 overflow-hidden rounded-xl border border-line bg-surface">
              <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/70 px-5 py-3.5">
                <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
                  {t("Últimas órdenes reales")}
                </h2>
                <span className="font-mono text-[10px] text-muted/60">
                  {selected.samples.length} {t("muestras")}
                </span>
              </header>
              {selected.samples.length === 0 ? (
                <p className="px-5 py-6 text-[12px] text-muted">
                  {t("Este despliegue todavía no ha enviado órdenes reales.")}
                </p>
              ) : (
                <div className="max-h-[420px] overflow-auto">
                  <table className="w-full min-w-[900px] text-left text-[11px]">
                    <thead className="sticky top-0 bg-surface-2 font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
                      <tr>
                        <th className="px-4 py-2.5 font-normal">{t("Hora")}</th>
                        <th className="px-4 py-2.5 font-normal">{t("Símbolo")}</th>
                        <th className="px-4 py-2.5 font-normal">{t("Acción")}</th>
                        <th className="px-4 py-2.5 text-right font-normal">{t("Ref.")}</th>
                        <th className="px-4 py-2.5 text-right font-normal">{t("Fill")}</th>
                        <th className="px-4 py-2.5 text-right font-normal">{t("Slippage")}</th>
                        <th className="px-4 py-2.5 text-right font-normal">{t("Spread")}</th>
                        <th className="px-4 py-2.5 text-right font-normal">{t("Latencia")}</th>
                        <th className="px-4 py-2.5 font-normal">{t("Estado")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line/60 font-mono">
                      {selected.samples.map((sample) => (
                        <tr key={sample.id}>
                          <td className="px-4 py-2 text-muted/80">
                            {formatDateTime(sample.requestedAt)}
                          </td>
                          <td className="px-4 py-2 text-ink/85">{sample.symbol}</td>
                          <td className="px-4 py-2 text-muted">
                            {actionLabel(sample.action, t)}{" "}
                            {sideLabel(sample.side, t)}
                          </td>
                          <td className="px-4 py-2 text-right text-muted">
                            {formatNumber(sample.requestedPrice, 5)}
                          </td>
                          <td className="px-4 py-2 text-right text-ink/80">
                            {sample.filledPrice > 0
                              ? formatNumber(sample.filledPrice, 5)
                              : "—"}
                          </td>
                          <td
                            className={`px-4 py-2 text-right ${
                              sample.ok
                                ? sample.slippagePct > 0
                                  ? "text-down"
                                  : "text-up"
                                : "text-muted"
                            }`}
                          >
                            {sample.ok ? formatPct(sample.slippagePct) : "—"}
                          </td>
                          <td className="px-4 py-2 text-right text-muted">
                            {formatNumber(sample.spreadPct, 4)}%
                          </td>
                          <td className="px-4 py-2 text-right text-muted">
                            {sample.latencyMs} ms
                          </td>
                          <td
                            className={`px-4 py-2 ${
                              sample.ok ? "text-up" : "text-down"
                            }`}
                          >
                            {sample.ok ? t("fill") : `${t("rechazo")} ${sample.retcode}`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {selected.samples.some((sample) => !sample.ok) && (
              <section className="mt-4 rounded-xl border border-down/30 bg-down/[0.05] px-4 py-3 text-[11.5px] leading-relaxed text-down">
                <p className="font-medium">{t("Rechazos recientes")}</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                  {selected.samples
                    .filter((sample) => !sample.ok)
                    .slice(0, 10)
                    .map((sample) => (
                      <li key={sample.id}>
                        {sample.symbol} · {actionLabel(sample.action, t)} ·{" "}
                        {sample.reason || t("sin detalle")}{" "}
                        <span className="text-down/70">({sample.retcode})</span>
                      </li>
                    ))}
                </ul>
              </section>
            )}
          </>
        )}

        {!selected && report.recentSamples.length > 0 && (
          <section className="card-shadow-sm mt-4 overflow-hidden rounded-xl border border-line bg-surface">
            <header className="border-b border-line/70 px-5 py-3.5">
              <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
                {t("Últimas órdenes reales")}
              </h2>
            </header>
            <div className="max-h-[420px] overflow-auto">
              <table className="w-full min-w-[840px] text-left text-[11px]">
                <thead className="sticky top-0 bg-surface-2 font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
                  <tr>
                    <th className="px-4 py-2.5 font-normal">{t("Hora")}</th>
                    <th className="px-4 py-2.5 font-normal">{t("Símbolo")}</th>
                    <th className="px-4 py-2.5 font-normal">{t("Acción")}</th>
                    <th className="px-4 py-2.5 text-right font-normal">{t("Slippage")}</th>
                    <th className="px-4 py-2.5 text-right font-normal">{t("Spread")}</th>
                    <th className="px-4 py-2.5 text-right font-normal">{t("Latencia")}</th>
                    <th className="px-4 py-2.5 font-normal">{t("Sesión")}</th>
                    <th className="px-4 py-2.5 font-normal">{t("Estado")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60 font-mono">
                  {report.recentSamples.map((sample) => (
                    <tr key={sample.id}>
                      <td className="px-4 py-2 text-muted/80">
                        {formatDateTime(sample.requestedAt)}
                      </td>
                      <td className="px-4 py-2 text-ink/85">{sample.symbol}</td>
                      <td className="px-4 py-2 text-muted">
                        {actionLabel(sample.action, t)}{" "}
                        {sideLabel(sample.side, t)}
                      </td>
                      <td
                        className={`px-4 py-2 text-right ${
                          sample.ok
                            ? sample.slippagePct > 0
                              ? "text-down"
                              : "text-up"
                            : "text-muted"
                        }`}
                      >
                        {sample.ok ? formatPct(sample.slippagePct) : "—"}
                      </td>
                      <td className="px-4 py-2 text-right text-muted">
                        {formatNumber(sample.spreadPct, 4)}%
                      </td>
                      <td className="px-4 py-2 text-right text-muted">
                        {sample.latencyMs} ms
                      </td>
                      <td className="px-4 py-2 text-muted">
                        {sessionLabel(sample.session, t)}
                      </td>
                      <td
                        className={`px-4 py-2 ${
                          sample.ok ? "text-up" : "text-down"
                        }`}
                      >
                        {sample.ok ? t("fill") : t("rechazo")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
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
        className={`mt-1 font-mono text-[18px] ${
          tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-ink"
        }`}
      >
        {value}
      </p>
      {hint && <p className="mt-0.5 text-[10px] text-muted/70">{hint}</p>}
    </div>
  );
}

function SessionTable({
  summary,
  t,
}: {
  summary: {
    bySession: Array<{
      session: string;
      attempts: number;
      fills: number;
      rejects: number;
      fillRatePct: number;
      avgSlippagePct: number | null;
      avgSpreadPct: number | null;
      avgLatencyMs: number | null;
    }>;
  };
  t: (key: string) => string;
}) {
  return (
    <section className="card-shadow-sm mt-4 overflow-hidden rounded-xl border border-line bg-surface">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/70 px-5 py-3.5">
        <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
          {t("Por sesión")}
        </h2>
        <span className="font-mono text-[10px] text-muted/60">
          {summary.bySession.length} {t("franjas")}
        </span>
      </header>
      {summary.bySession.length === 0 ? (
        <p className="px-5 py-6 text-[12px] text-muted">
          {t("Sin órdenes suficientes para agrupar por sesión.")}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-[11px]">
            <thead className="bg-surface-2/60 font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
              <tr>
                <th className="px-4 py-2.5 font-normal">{t("Sesión")}</th>
                <th className="px-4 py-2.5 text-right font-normal">{t("Órdenes")}</th>
                <th className="px-4 py-2.5 text-right font-normal">{t("Fill")}</th>
                <th className="px-4 py-2.5 text-right font-normal">{t("Slippage")}</th>
                <th className="px-4 py-2.5 text-right font-normal">{t("Spread")}</th>
                <th className="px-4 py-2.5 text-right font-normal">{t("Latencia")}</th>
                <th className="px-4 py-2.5 text-right font-normal">{t("Rechazos")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60 font-mono">
              {summary.bySession.map((row) => (
                <tr key={row.session}>
                  <td className="px-4 py-2.5 text-ink/80">
                    {sessionLabel(row.session, t)}
                  </td>
                  <td className="px-4 py-2.5 text-right text-muted">
                    {row.attempts}
                  </td>
                  <td className="px-4 py-2.5 text-right text-ink/80">
                    {formatNumber(row.fillRatePct, 1)}%
                  </td>
                  <td className="px-4 py-2.5 text-right text-muted">
                    {row.avgSlippagePct === null
                      ? "—"
                      : formatPct(row.avgSlippagePct)}
                  </td>
                  <td className="px-4 py-2.5 text-right text-muted">
                    {row.avgSpreadPct === null
                      ? "—"
                      : `${formatNumber(row.avgSpreadPct, 4)}%`}
                  </td>
                  <td className="px-4 py-2.5 text-right text-muted">
                    {row.avgLatencyMs === null
                      ? "—"
                      : `${formatNumber(row.avgLatencyMs, 0)} ms`}
                  </td>
                  <td
                    className={`px-4 py-2.5 text-right ${
                      row.rejects > 0 ? "text-down" : "text-muted"
                    }`}
                  >
                    {row.rejects}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
