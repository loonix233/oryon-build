import Link from "next/link";
import { Suspense } from "react";
import { AlgoTradingButton } from "@/components/AlgoTradingButton";
import { DeleteAllDeploymentsButton } from "@/components/DeleteAllDeploymentsButton";
import { DeploymentDeleteButton } from "@/components/DeploymentDeleteButton";
import { DeploymentStartButton } from "@/components/DeploymentStartButton";
import { Mt5SetupCard } from "@/components/Mt5SetupCard";
import { Mt5AccountButton } from "@/components/Mt5AccountButton";
import { Nav } from "@/components/Nav";
import { PageHelp } from "@/components/PageHelp";
import { RenameBotButton } from "@/components/RenameBotButton";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { formatDateTime, formatNumber } from "@/lib/format";
import { bridgeHealth, type BridgeHealth } from "@/lib/live/bridge";
import { deploymentTiming } from "@/lib/live/schedule";
import { ensureRuntime } from "@/lib/live/runtime";
import { listLiveDeployments } from "@/lib/persistence/live";
import { runnerViews } from "@/lib/runner/view";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Despliegues") };
}

async function loadBridge(): Promise<
  { ok: true; health: BridgeHealth } | { ok: false; error: string }
> {
  try {
    const health = await Promise.race([
      bridgeHealth(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("El puente tardó demasiado en responder.")), 3_000),
      ),
    ]);
    return { ok: true, health };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo contactar con el puente de MT5.",
    };
  }
}

/**
 * Estado que el PC publica en la web. En Vercel no hay MetaTrader, así que la
 * página se apoya en el último informe del ejecutor remoto.
 */
async function loadRemote(userId: string) {
  const [bot, info] = await Promise.all([
    prisma.remoteBot.findUnique({ where: { userId } }),
    prisma.runnerInfo.findUnique({ where: { userId } }),
  ]);
  return runnerViews({ bot, info, strategies: [] });
}

type RemoteView = Awaited<ReturnType<typeof loadRemote>>;

function statusLabel(status: string): string {
  if (status === "running") return "en marcha";
  if (status === "error") return "error";
  return "detenido";
}

function statusClass(status: string): string {
  if (status === "running") return "border-up/40 bg-up/10 text-up";
  if (status === "error") return "border-down/40 bg-down/10 text-down";
  return "border-line bg-surface-2 text-muted";
}

export default async function OperatePage() {
  const t = await getT();
  return (
    <>
      <Nav />

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-12">
        <header className="mb-8 flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
              <span className="h-px w-6 bg-accent/40" />
              {t("despliegues")}
            </p>
            <h1 className="mt-3 font-display text-[38px] leading-none tracking-tight text-ink">
              {t("Despliegues")}
            </h1>
            <p className="mt-3 max-w-2xl text-[13px] leading-[1.8] text-muted">
              {t("Órdenes enviadas a MetaTrader 5 a través del puente local. Empieza siempre en simulación: usa precios reales sin arriesgar dinero.")}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/bot"
              className="self-start rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent sm:self-auto"
            >
              {t("Piloto automático")}
            </Link>
            <Link
              href="/strategies"
              className="self-start rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90 sm:self-auto"
            >
              {t("Elegir estrategia")}
            </Link>
          </div>
        </header>

        <PageHelp
          title={t("Qué es un despliegue y qué hace por ti")}
          intro={t("Un despliegue conecta una versión de tu estrategia con el puente local de MetaTrader 5. Oryon evalúa cada vela nueva y abre, ajusta o cierra la posición.")}
          items={[
            { title: t("Simulación o real"), body: t("En simulación usa precios y especificaciones del bróker pero no envía órdenes. En real envía órdenes a mercado al terminal conectado.") },
            { title: t("Riesgo por operación"), body: t("El porcentaje de equity define el lote a partir del stop de la estrategia. Nunca abre más de una posición por despliegue.") },
            { title: t("Freno de mano"), body: t("Si la pérdida del día supera el máximo configurado, cierra la posición y se detiene solo. También puedes detenerlo y cerrar desde aquí.") },
            { title: t("Magic propio"), body: t("Cada despliegue usa un identificador distinto, así Oryon solo toca sus propias órdenes y no las que hayas abierto a mano.") },
          ]}
          note={t("Operar en real exige el trading algorítmico activo en MT5 y, si la cuenta es real, marcar «Permitir cuenta real». En demo no se arriesga dinero.")}
        />

        <Suspense fallback={<OperateSkeleton />}>
          <Operate />
        </Suspense>
      </main>
    </>
  );
}

async function Operate() {
  const t = await getT();
  const user = await requireUser();
  await ensureRuntime();
  // En la web no hay puente que consultar: se evita esperar 3 s en cada visita.
  const [deployments, remote] = await Promise.all([
    listLiveDeployments(user.id),
    loadRemote(user.id),
  ]);
  const bridge = await loadBridge();

  return (
    <>
      {bridge.ok ? (
        <BridgeCard health={bridge.health} />
      ) : (
        <RemoteCard remote={remote} />
      )}

      {!bridge.ok ? <Mt5SetupCard /> : null}

      <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
          {t("Despliegues")}
        </h2>
        {deployments.length > 0 ? (
          <DeleteAllDeploymentsButton count={deployments.length} />
        ) : null}
      </div>

      {bridge.ok ? (
        deployments.length === 0 ? (
          <EmptyLocal />
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {deployments.map((deployment) => {
              const timing = deploymentTiming({
                symbol: deployment.symbol,
                timeframe: deployment.timeframe,
              });
              return (
              <div key={deployment.id} className="relative">
                <div className="card-shadow-sm relative flex flex-col rounded-xl border border-line bg-surface p-5 transition hover:border-accent/40">
                {/* La tarjeta entera abre el detalle; los botones de abajo
                    quedan por encima para iniciar o detener sin navegar. */}
                <Link
                  href={`/operar/${deployment.id}`}
                  aria-label={`${t("Ver detalle")} · ${t(deployment.strategyName)}`}
                  className="absolute inset-0 z-0"
                />
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-display text-[22px] leading-none text-ink">
                      <Link
                        href={`/operar/${deployment.id}`}
                        className="transition hover:text-accent"
                      >
                        {t(deployment.botName || deployment.strategyName)}
                      </Link>
                    </p>
                    {deployment.botName ? (
                      <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.1em] text-muted/70">
                        {t("Estrategia")} · {t(deployment.strategyName)}
                      </p>
                    ) : null}
                    <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                      {t("v")}{deployment.version} · {deployment.symbol} ·{" "}
                      {deployment.timeframe}
                    </p>
                    <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.1em] text-muted/70">
                      {t(timing.marketLabel)} ·{" "}
                      {timing.market === "crypto"
                        ? t("24/7")
                        : timing.open
                          ? t("Mercado abierto")
                          : t("Mercado cerrado")}{" "}
                      · {t("Cada vela de")}{" "}
                      {deployment.timeframe.toUpperCase()}
                    </p>
                    {deployment.lastDecision ? (
                      <p className="mt-1 text-[10px] leading-relaxed text-muted/70">
                        {deployment.lastDecision}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.14em] ${statusClass(
                        deployment.status,
                      )}`}
                    >
                      {statusLabel(deployment.status)}
                    </span>
                    <span
                      className={`font-mono text-[9px] uppercase tracking-[0.14em] ${
                        deployment.mode === "live"
                          ? deployment.allowReal
                            ? "text-down"
                            : "text-accent"
                          : "text-muted/80"
                      }`}
                    >
                      {deployment.mode === "live"
                        ? deployment.allowReal
                          ? t("real")
                          : t("demo")
                        : t("simulación")}
                    </span>
                    <RenameBotButton
                      kind="deployment"
                      target={deployment.id}
                      currentName={deployment.botName || deployment.strategyName}
                      compact
                    />
                  </div>
                </div>

                <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-line/60 pt-3 font-mono text-[10px]">
                  <div>
                    <dt className="text-muted/60">{t("equity")}</dt>
                    <dd className="mt-0.5 text-[12px] text-ink/85">
                      {deployment.equity === null
                        ? "—"
                        : formatNumber(deployment.equity)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted/60">{t("abierto")}</dt>
                    <dd
                      className={`mt-0.5 text-[12px] ${
                        (deployment.openPnl ?? 0) >= 0 ? "text-up" : "text-down"
                      }`}
                    >
                      {deployment.openPnl === null
                        ? "—"
                        : formatNumber(deployment.openPnl)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted/60">{t("cerrado")}</dt>
                    <dd
                      className={`mt-0.5 text-[12px] ${
                        deployment.closedPnl >= 0 ? "text-up" : "text-down"
                      }`}
                    >
                      {formatNumber(deployment.closedPnl)}
                    </dd>
                  </div>
                </dl>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line/60 pt-3 font-mono text-[9px] text-muted/70">
                  <span>
                    {deployment.closedTrades}{" "}
                    {deployment.closedTrades === 1 ? t("operación") : t("operaciones")} ·{" "}
                    {deployment.openOrders}{" "}
                    {deployment.openOrders === 1 ? t("abierta") : t("abiertas")}
                  </span>
                  <span>
                    {deployment.lastTickAt
                      ? formatDateTime(new Date(deployment.lastTickAt))
                      : t("sin ciclos")}
                  </span>
                </div>

                {deployment.lastError && (
                  <p className="mt-2 line-clamp-2 rounded-md border border-down/20 bg-down/5 px-2.5 py-1.5 text-[10px] leading-relaxed text-down">
                    {deployment.lastError}
                  </p>
                )}

                <div className="relative z-10 mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line/60 pt-3">
                  <DeploymentStartButton
                    id={deployment.id}
                    status={deployment.status}
                    mode={deployment.mode}
                  />
                  <Link
                    href={`/operar/${deployment.id}`}
                    className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-accent transition hover:underline"
                  >
                    {t("Ver detalle")}
                  </Link>
                </div>
                </div>
                <DeploymentDeleteButton
                  id={deployment.id}
                  name={deployment.strategyName}
                  status={deployment.status}
                />
              </div>
              );
            })}
          </div>
        )
      ) : (
        <RemoteDeployments remote={remote} />
      )}

      <p className="mt-8 border-t border-line/60 pt-4 text-[10px] leading-relaxed text-muted/70">
        {t("Oryon no custodia fondos ni conecta con el bróker desde internet: solo habla con el puente local, que usa la sesión abierta de MetaTrader 5. Revisa el límite de pérdida diaria y el tamaño de cada operación antes de pasar a órdenes reales.")}
      </p>
    </>
  );
}

async function BridgeCard({ health }: { health: BridgeHealth }) {
  const t = await getT();
  return (
    <section className="card-shadow-sm rounded-xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-mono text-[9px] uppercase tracking-[0.22em] text-muted">
            {t("puente de metaTrader 5")}
          </h2>
          <p className="mt-2 font-display text-[22px] leading-none text-ink">
            {health.account.login} · {health.account.server}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
            <span
              className={
                health.account.trade_mode === 0 ? "text-accent" : "text-down"
              }
            >
              {health.account.trade_mode === 0 ? t("cuenta demo") : t("cuenta real")}
            </span>
            <span>
              {t("balance")} {formatNumber(health.account.balance)}{" "}
              {health.account.currency}
            </span>
            <span>
              {t("equity")} {formatNumber(health.account.equity)}{" "}
              {health.account.currency}
            </span>
            <span
              className={health.terminal.trade_allowed ? "text-up" : "text-down"}
            >
              {t("algo trading")}{" "}
              {health.terminal.trade_allowed ? t("activo") : t("apagado")}
            </span>
            <span>{t("build")} {health.terminal.build}</span>
          </div>
          {health.account.trade_mode === 0 &&
          !health.terminal.trade_allowed ? (
            <div className="mt-3">
              <p className="text-[12px] text-down">
                {t("Sin el trading algorítmico, MT5 rechaza todas las órdenes.")}
              </p>
              <AlgoTradingButton />
            </div>
          ) : null}
        </div>
        <span className="rounded-full border border-up/40 bg-up/10 px-3 py-1 font-mono text-[9px] uppercase tracking-[0.16em] text-up">
          {t("conectado")}
        </span>
        <Mt5AccountButton
          login={health.account.login}
          server={health.account.server}
        />
      </div>
    </section>
  );
}

/**
 * En la web no hay puente: se muestra el PC que ejecuta el piloto. La web solo
 * guarda la orden; el estado real llega en el informe del ejecutor.
 */
async function RemoteCard({ remote }: { remote: RemoteView }) {
  const t = await getT();
  const status = remote.status;
  const running = status.running.filter((row) => row.status === "running");

  return (
    <section className="card-shadow-sm rounded-xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-mono text-[9px] uppercase tracking-[0.22em] text-muted">
            {t("tu PC con metaTrader 5")}
          </h2>
          <p
            className={`mt-2 font-display text-[22px] leading-none ${
              status.online ? "text-ink" : "text-muted"
            }`}
          >
            {status.online
              ? status.account || status.host || t("PC conectado")
              : t("PC sin conexión")}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
            {status.online ? (
              <>
                <span className="text-up">
                  {running.length} {t("en marcha ·")} {status.running.length} {t("despliegues")}
                </span>
                {status.equity > 0 ? (
                  <span>{t("equity")} {formatNumber(status.equity)}</span>
                ) : null}
              </>
            ) : (
              <span>
                {status.lastSeenAt
                  ? `${t("última señal")} ${formatDateTime(new Date(status.lastSeenAt))}`
                  : t("todavía no se ha conectado")}
              </span>
            )}
          </div>
          <p className="mt-3 max-w-xl text-[12px] leading-relaxed text-muted">
            {t("La web no habla con MetaTrader 5: el piloto se ejecuta en tu PC con la app de Oryon abierta. Desde")} <em>{t("Piloto automático")}</em> {t("eliges estrategia y mercados; el PC los aplica en menos de 20 segundos.")}
          </p>
          {status.lastError ? (
            <p className="mt-3 rounded-md border border-down/20 bg-down/5 px-2.5 py-1.5 text-[10px] leading-relaxed text-down">
              {status.lastError}
            </p>
          ) : null}
          <Link
            href="/bot"
            className="mt-4 inline-block rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
          >
            {running.length > 0 ? t("Gestionar el piloto") : t("Configurar el piloto")}
          </Link>
        </div>
        <span
          className={`rounded-full border px-3 py-1 font-mono text-[9px] uppercase tracking-[0.16em] ${
            status.online
              ? "border-up/40 bg-up/10 text-up"
              : "border-line bg-surface-2 text-muted"
          }`}
        >
          {status.online ? t("conectado") : t("desconectado")}
        </span>
      </div>
    </section>
  );
}

async function RemoteDeployments({ remote }: { remote: RemoteView }) {
  const t = await getT();
  const rows = remote.status.running;

  if (rows.length === 0) {
    return (
      <div className="mt-4 rounded-xl border border-dashed border-line bg-surface px-8 py-14 text-center">
        <p className="font-display text-[26px] text-ink">
          {remote.status.online
            ? t("El PC está listo, sin piloto en marcha")
            : t("No hay despliegues todavía")}
        </p>
        <p className="mx-auto mt-3 max-w-md text-[13px] leading-[1.8] text-muted">
          {remote.status.online
            ? t(
                "Elige una estrategia y los mercados que quieres vigilar; Oryon los abrirá en MetaTrader 5.",
              )
            : t(
                "Abre Oryon en tu PC y empareja la app para que la web pueda enviarle órdenes. Después configura el piloto desde aquí.",
              )}
        </p>
        <Link
          href="/bot"
          className="mt-6 inline-block rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
        >
          {t("Ir al piloto automático")}
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-4 grid gap-4 md:grid-cols-2">
      {rows.map((row) => (
        <div
          key={row.symbol}
          className="card-shadow-sm flex flex-col rounded-xl border border-line bg-surface p-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate font-display text-[22px] leading-none text-ink">
                {row.symbol}
              </p>
              <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                {t("piloto remoto ·")} {row.openOrders}{" "}
                {row.openOrders === 1
                  ? t("posición abierta")
                  : t("posiciones abiertas")}
              </p>
            </div>
            <span
              className={`shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.14em] ${statusClass(
                row.status,
              )}`}
            >
              {statusLabel(row.status)}
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line/60 pt-3 font-mono text-[9px] text-muted/70">
            <span>
              {row.lastTickAt
                ? `${t("último ciclo")} ${formatDateTime(new Date(row.lastTickAt))}`
                : t("sin ciclos")}
            </span>
            <span>{t("cerrado")} {formatNumber(row.closedPnl)}</span>
          </div>

          {row.lastError ? (
            <p className="mt-2 line-clamp-2 rounded-md border border-down/20 bg-down/5 px-2.5 py-1.5 text-[10px] leading-relaxed text-down">
              {row.lastError}
            </p>
          ) : null}
        </div>
      ))}
    </div>
  );
}

async function EmptyLocal() {
  const t = await getT();
  return (
    <div className="mt-4 rounded-xl border border-dashed border-line bg-surface px-8 py-14 text-center">
      <p className="font-display text-[26px] text-ink">
        {t("Todavía no hay despliegues")}
      </p>
      <p className="mx-auto mt-3 max-w-md text-[13px] leading-[1.8] text-muted">
        {t("Abre una estrategia guardada y pulsa")} <em>{t("Operar en MT5")}</em> {t("para crear un despliegue en simulación o con órdenes reales.")}
      </p>
      <Link
        href="/strategies"
        className="mt-6 inline-block rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
      >
        {t("Ir a la biblioteca")}
      </Link>
    </div>
  );
}

function OperateSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="h-28 animate-pulse rounded-xl border border-line bg-surface-2/60" />
      <div className="h-5 w-28 animate-pulse rounded bg-surface-2" />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="h-48 animate-pulse rounded-xl border border-line bg-surface-2/60" />
        <div className="h-48 animate-pulse rounded-xl border border-line bg-surface-2/60" />
      </div>
    </div>
  );
}
