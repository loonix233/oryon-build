import Link from "next/link";
import { Nav } from "@/components/Nav";
import { AppOnlySection } from "@/components/AppOnlySection";
import { PageHelp } from "@/components/PageHelp";
import { RiskStopButton } from "@/components/RiskStopButton";
import { requireUser } from "@/lib/auth/session";
import { formatDateTime, formatNumber, formatPct } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import {
  getRiskOverview,
  type PositionSource,
  type RiskOverview,
} from "@/lib/risk/overview";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Centro de riesgo") };
}

function sourceLabel(source: PositionSource): string {
  if (source === "strategy") return "estrategia";
  if (source === "telegram") return "Telegram";
  if (source === "mirror") return "espejo";
  return "manual";
}

function statusClass(status: string): string {
  if (status === "running") return "border-up/40 bg-up/10 text-up";
  if (status === "error") return "border-down/40 bg-down/10 text-down";
  return "border-line bg-surface-2 text-muted";
}

function correlationClass(value: number | null): string {
  if (value === null) return "text-muted/40";
  if (value >= 0.8) return "bg-down/20 text-down";
  if (value >= 0.5) return "bg-accent-2/20 text-accent-2";
  if (value <= -0.5) return "bg-up/20 text-up";
  return "text-ink/70";
}

export default async function RiskPage() {
  // Sin Suspense de página: en esta versión de Next el contenido transmitido
  // no se revelaba y la pantalla se quedaba en el esqueleto para siempre.
  if (process.env.ORYON_DESKTOP_AUTOLOGIN !== "true") {
    const t = await getT();
    return <AppOnlySection title={t("Centro de riesgo")} path="/riesgo" />;
  }
  return <RiskContent />;
}

async function RiskContent() {
  const t = await getT();
  const user = await requireUser();
  const risk = await getRiskOverview(user.id);
  const summary = risk.summary;
  const totalPnl = summary
    ? summary.unrealizedPnl + summary.realizedToday
    : null;
  const totalPnlPct =
    summary && summary.balance > 0 && totalPnl !== null
      ? (totalPnl / summary.balance) * 100
      : null;

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-12">
        <header className="mb-8 flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
              <span className="h-px w-6 bg-accent/40" />
              {t("riesgo")}
            </p>
            <h1 className="mt-3 font-display text-[38px] leading-none tracking-tight text-ink">
              {t("Centro de riesgo")}
            </h1>
            <p className="mt-3 max-w-2xl text-[13px] leading-[1.8] text-muted">
              {t(
                "Una vista para saber cuánto está expuesto Oryon ahora mismo y pararlo todo si algo no cuadra.",
              )}
            </p>
          </div>
          <Link
            href="/riesgo"
            className="self-start rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent sm:self-auto"
          >
            {t("Actualizar")}
          </Link>
        </header>

        <PageHelp
          title={t("Riesgo agregado, no solo por estrategia")}
          intro={t(
            "Cada despliegue tiene su propio riesgo, pero el dinero es uno. Esta pantalla suma lo que está abierto, avisa de correlaciones altas y ofrece una parada global que no borra nada.",
          )}
          items={[
            {
              title: t("Qué se cierra"),
              body: t(
                "Tú decides: solo las posiciones de Oryon (despliegues, espejo y señales de Telegram), solo tus operaciones manuales o ambas.",
              ),
            },
            {
              title: t("Qué se detiene"),
              body: t(
                "Despliegues activos, piloto remoto, espejo y auto-ejecución de Telegram. Las estrategias y el historial se conservan.",
              ),
            },
            {
              title: t("Correlación"),
              body: t(
                "Se calcula con retornos diarios de los símbolos expuestos. Si dos posiciones se mueven juntas, el riesgo real es mayor que el configurado.",
              ),
            },
          ]}
          note={t(
            "Esta pantalla es una herramienta de control, no una garantía. El bróker puede rechazar un cierre o no responder; revisa los errores que devuelve la parada.",
          )}
        />

        {risk.bridgeError && (
          <div className="mt-6 rounded-xl border border-accent-2/30 bg-accent-2/[0.05] px-4 py-3 text-[12px] leading-relaxed text-accent-2">
            <p className="font-medium">{t("Sin datos de MetaTrader 5")}</p>
            <p className="mt-1 text-muted">{risk.bridgeError}</p>
            <p className="mt-1 text-muted">
              {t(
                "Los despliegues y los porcentajes configurados siguen visibles. Arranca el puente para ver posiciones, margen y P&L reales.",
              )}
            </p>
          </div>
        )}

        <section className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Metric
            label={t("Equity")}
            value={
              summary
                ? `${formatNumber(summary.equity)} ${summary.currency}`
                : "—"
            }
            hint={
              summary
                ? `${t("balance")} ${formatNumber(summary.balance)}`
                : t("sin puente")
            }
          />
          <Metric
            label={t("P&L hoy")}
            value={totalPnl === null ? "—" : formatNumber(totalPnl)}
            hint={totalPnlPct === null ? t("sin datos") : formatPct(totalPnlPct)}
            tone={totalPnl !== null && totalPnl >= 0 ? "up" : "down"}
          />
          <Metric
            label={t("Exposición")}
            value={
              summary ? `${formatNumber(summary.exposurePct, 1)}%` : "—"
            }
            hint={
              summary
                ? `${t("margen")} ${formatNumber(summary.marginLevel, 0)}%`
                : t("sin datos")
            }
          />
          <Metric
            label={t("Riesgo configurado")}
            value={`${formatNumber(risk.configuredRiskPct, 1)}%`}
            hint={`${risk.runningDeployments} ${t("despliegues activos")}`}
            tone={risk.configuredRiskPct > 100 ? "down" : undefined}
          />
        </section>

        <section className="card-shadow-sm mt-4 flex flex-col gap-4 rounded-xl border border-down/30 bg-down/[0.03] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-down">
              {t("Parada global")}
            </p>
            <h2 className="mt-1 font-display text-[22px] text-ink">
              {t("Detener todo y cerrar posiciones")}
            </h2>
            <p className="mt-1 max-w-xl text-[11px] leading-relaxed text-muted">
              {t(
                "No borra estrategias ni despliegues. Desactiva el piloto remoto, el espejo y la auto-ejecución de Telegram para que no vuelvan a arrancar solos.",
              )}
            </p>
            <p className="mt-1 max-w-xl text-[11px] leading-relaxed text-muted">
              {t(
                "Puedes cerrar solo las posiciones de Oryon, solo tus operaciones manuales o ambas.",
              )}
            </p>
          </div>
          <RiskStopButton
            runningDeployments={risk.runningDeployments}
            openPositions={risk.positions.length}
            oryonOpen={risk.positions.filter((position) => position.managed).length}
            manualOpen={
              risk.positions.filter((position) => !position.managed).length
            }
            mirrorOpen={risk.mirror?.openOrders ?? 0}
            telegramAuto={risk.telegram?.autoExecuteEnabled ?? false}
          />
        </section>

        <section className="card-shadow-sm mt-6 overflow-hidden rounded-xl border border-line bg-surface">
          <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/70 px-5 py-3.5">
            <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
              {t("Despliegues")}
            </h2>
            <span className="font-mono text-[10px] text-muted/60">
              {risk.deployments.length} {t("en total")} ·{" "}
              {risk.runningDeployments} {t("activos")}
            </span>
          </header>

          {risk.deployments.length === 0 ? (
            <p className="px-5 py-8 text-[12px] text-muted">
              {t("Todavía no hay despliegues. Crea uno desde una estrategia.")}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-[11px]">
                <thead className="bg-surface-2/60 font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
                  <tr>
                    <th className="px-4 py-2.5 font-normal">{t("Estrategia")}</th>
                    <th className="px-4 py-2.5 font-normal">{t("Símbolo")}</th>
                    <th className="px-4 py-2.5 font-normal">{t("Modo")}</th>
                    <th className="px-4 py-2.5 font-normal">{t("Estado")}</th>
                    <th className="px-4 py-2.5 text-right font-normal">{t("Riesgo")}</th>
                    <th className="px-4 py-2.5 text-right font-normal">{t("Límite diario")}</th>
                    <th className="px-4 py-2.5 text-right font-normal">{t("P&L abierto")}</th>
                    <th className="px-4 py-2.5 text-right font-normal">{t("Último tick")}</th>
                    <th className="px-4 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60 font-mono">
                  {risk.deployments.map((deployment) => (
                    <tr key={deployment.id}>
                      <td className="max-w-[190px] truncate px-4 py-2.5 text-ink/85">
                        {t(deployment.strategyName)}
                      </td>
                      <td className="px-4 py-2.5 text-ink/80">
                        {deployment.symbol}
                      </td>
                      <td className="px-4 py-2.5 text-muted">
                        {deployment.mode === "live" ? t("real") : t("simulación")}
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[9px] uppercase tracking-[0.1em] ${statusClass(
                            deployment.status,
                          )}`}
                        >
                          {deployment.status === "running"
                            ? t("activo")
                            : deployment.status === "error"
                              ? t("error")
                              : t("parado")}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right text-ink/80">
                        {formatNumber(deployment.riskPct, 1)}%
                      </td>
                      <td className="px-4 py-2.5 text-right text-muted">
                        {formatNumber(deployment.maxDailyLossPct, 1)}%
                      </td>
                      <td
                        className={`px-4 py-2.5 text-right ${
                          (deployment.openPnl ?? 0) >= 0
                            ? "text-up"
                            : "text-down"
                        }`}
                      >
                        {deployment.openPnl === null
                          ? "—"
                          : formatNumber(deployment.openPnl)}
                      </td>
                      <td className="px-4 py-2.5 text-right text-muted/70">
                        {deployment.lastTickAt
                          ? formatDateTime(deployment.lastTickAt)
                          : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Link
                          href={`/operar/${deployment.id}`}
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
          )}
        </section>

        <section className="card-shadow-sm mt-4 overflow-hidden rounded-xl border border-line bg-surface">
          <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/70 px-5 py-3.5">
            <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
              {t("Posiciones abiertas")}
            </h2>
            <span className="font-mono text-[10px] text-muted/60">
              {risk.positions.length} ·{" "}
              {risk.positions.filter((position) => position.managed).length}{" "}
              {t("gestionadas por Oryon")}
            </span>
          </header>

          {risk.positions.length === 0 ? (
            <p className="px-5 py-8 text-[12px] text-muted">
              {t(
                "No hay posiciones abiertas en la cuenta. Si el puente está apagado, no se pueden leer.",
              )}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-[11px]">
                <thead className="bg-surface-2/60 font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
                  <tr>
                    <th className="px-4 py-2.5 font-normal">{t("Símbolo")}</th>
                    <th className="px-4 py-2.5 font-normal">{t("Lado")}</th>
                    <th className="px-4 py-2.5 text-right font-normal">{t("Volumen")}</th>
                    <th className="px-4 py-2.5 text-right font-normal">{t("P&L")}</th>
                    <th className="px-4 py-2.5 font-normal">{t("Origen")}</th>
                    <th className="px-4 py-2.5 font-normal">{t("Magic")}</th>
                    <th className="px-4 py-2.5 font-normal">{t("Estrategia")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60 font-mono">
                  {risk.positions.map((position) => (
                    <tr key={position.ticket}>
                      <td className="px-4 py-2.5 text-ink/85">
                        {position.symbol}
                      </td>
                      <td
                        className={
                          position.type === "buy" ? "text-up" : "text-down"
                        }
                      >
                        {position.type === "buy" ? t("largo") : t("corto")}
                      </td>
                      <td className="px-4 py-2.5 text-right text-ink/80">
                        {formatNumber(position.volume, 2)}
                      </td>
                      <td
                        className={`px-4 py-2.5 text-right ${
                          position.profit >= 0 ? "text-up" : "text-down"
                        }`}
                      >
                        {formatNumber(position.profit)}
                      </td>
                      <td className="px-4 py-2.5 text-muted">
                        {t(sourceLabel(position.source))}
                      </td>
                      <td className="px-4 py-2.5 text-muted/70">
                        {position.magic || "—"}
                      </td>
                      <td className="max-w-[180px] truncate px-4 py-2.5 text-muted">
                        {position.strategyName
                          ? t(position.strategyName)
                          : position.managed
                            ? t("Oryon")
                            : t("manual")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <CorrelationCard risk={risk} t={t} />
      </main>
    </>
  );
}

function CorrelationCard({
  risk,
  t,
}: {
  risk: RiskOverview;
  t: (key: string) => string;
}) {
  const data = risk.correlation;

  return (
    <section className="card-shadow-sm mt-4 overflow-hidden rounded-xl border border-line bg-surface">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/70 px-5 py-3.5">
        <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
          {t("Correlación")}
        </h2>
        <span className="font-mono text-[10px] text-muted/60">
          {data ? `${data.symbols.length} ${t("símbolos")}` : t("sin datos")}
        </span>
      </header>

      {data ? (
        <div className="p-5">
          <div className="overflow-x-auto">
            <table className="text-[10px]">
              <thead>
                <tr>
                  <th className="px-2 py-1.5" />
                  {data.symbols.map((symbol) => (
                    <th
                      key={symbol}
                      className="px-2 py-1.5 font-mono text-[9px] text-muted"
                    >
                      {symbol}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.symbols.map((symbol, row) => (
                  <tr key={symbol}>
                    <th className="whitespace-nowrap px-2 py-1.5 text-left font-mono text-[9px] text-muted">
                      {symbol}
                    </th>
                    {data.matrix[row].map((value, column) => (
                      <td
                        key={`${symbol}-${data.symbols[column]}`}
                        className={`px-2 py-1.5 text-center font-mono text-[9px] ${correlationClass(
                          value,
                        )}`}
                      >
                        {value === null ? "—" : value.toFixed(2)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="mt-4 space-y-1.5 text-[11px] text-muted">
            {data.top.map((pair) => (
              <li key={`${pair.a}-${pair.b}`}>
                <span className="font-mono text-ink/80">
                  {pair.a} / {pair.b}
                </span>{" "}
                {pair.value.toFixed(2)}
              </li>
            ))}
          </ul>

          {data.warning && (
            <p className="mt-3 rounded-lg border border-accent-2/30 bg-accent-2/[0.05] px-3 py-2 text-[11px] leading-relaxed text-accent-2">
              {t(data.warning)}
            </p>
          )}
          {risk.correlationNote && (
            <p className="mt-2 text-[10px] leading-relaxed text-muted/70">
              {t(risk.correlationNote)}
            </p>
          )}
        </div>
      ) : (
        <p className="px-5 py-6 text-[12px] leading-relaxed text-muted">
          {risk.correlationNote ??
            t(
              "La correlación aparece cuando hay al menos dos símbolos con posiciones o despliegues activos.",
            )}
        </p>
      )}
    </section>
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
    <div className="card-shadow-sm rounded-xl border border-line bg-surface px-4 py-3.5">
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
