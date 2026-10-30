import Link from "next/link";
import { Suspense } from "react";
import type { Prisma } from "@prisma/client";
import { Nav } from "@/components/Nav";
import { CopySyncButton } from "@/components/CopySyncButton";
import { ExternalPositions } from "@/components/ExternalPositions";
import { FieldHelp } from "@/components/FieldHelp";
import { FollowSignalButton } from "@/components/FollowSignalButton";
import { MirrorPanel } from "@/components/MirrorPanel";
import { PageHelp } from "@/components/PageHelp";
import { TelegramPanel } from "@/components/TelegramPanel";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { HELP } from "@/lib/ui/help";
import { ensureMirrorRuntime } from "@/lib/copy/mirror";
import { sourceHealth } from "@/lib/copy/source";
import {
  MAX_DRAWDOWN,
  MIN_PROFIT_FACTOR,
  MIN_TRADES,
  MIN_WEEKS,
  qualityLabel,
  riskLevel,
  type SignalMetrics,
} from "@/lib/copy/score";
import { formatDateTime, formatNumber } from "@/lib/format";
import { bridgeAccount, type BridgeAccount, type BridgePosition } from "@/lib/live/bridge";

export const metadata = {
  title: "Copy trading",
};

type CopySearchParams = Promise<{
  filtro?: string | string[];
  orden?: string | string[];
  riesgo?: string | string[];
  mes?: string | string[];
  dd?: string | string[];
  semanas?: string | string[];
  ops?: string | string[];
  pf?: string | string[];
  precio?: string | string[];
  subs?: string | string[];
}>;

const RISK_LEVELS = new Set(["bajo", "medio", "alto", "extremo"]);

function numberParam(
  value: string | string[] | undefined,
  min: number,
  max: number,
): number | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === undefined || raw.trim() === "") return null;
  const parsed = Number(raw.replace(",", "."));
  if (!Number.isFinite(parsed)) return null;
  return Math.min(max, Math.max(min, parsed));
}

const RISK_CLASS: Record<string, string> = {
  bajo: "border-up/40 bg-up/10 text-up",
  medio: "border-line bg-surface-2 text-muted",
  alto: "border-accent/40 bg-accent/5 text-accent",
  extremo: "border-down/40 bg-down/10 text-down",
};

export default function CopyPage({
  searchParams,
}: {
  searchParams: CopySearchParams;
}) {
  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-12">
        <header className="mb-8 flex flex-col gap-5 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
              <span className="h-px w-6 bg-accent/40" />
              copy trading
            </p>
            <h1 className="mt-3 font-display text-[38px] leading-none tracking-tight text-ink">
              Los que ganan, ordenados
            </h1>
            <p className="mt-3 max-w-2xl text-[13px] leading-[1.8] text-muted">
              El catálogo público de señales de MQL5, leído y puntuado en local.
              Filtramos por rentabilidad reciente, drawdown, antigüedad y tamaño
              de muestra: no por un crecimiento acumulado que ya pasó.
            </p>
          </div>
          <CopySyncButton />
        </header>

        <PageHelp
          title="Copiar a otro trader sin inventos"
          intro="Oryon ordena y puntúa el catálogo público de señales de MQL5. La copia la ejecuta MetaTrader 5 (o el espejo local), nunca un bot que opere a ciegas."
          items={[
            { title: "Catálogo y nota", body: "Cada señal recibe una nota de 0 a 100 con su rentabilidad mensual, drawdown, antigüedad y tamaño de muestra. El historial largo pesa más que un mes de suerte." },
            { title: "Seguir no es copiar", body: "«Seguir» solo guarda la señal en tu lista. Para copiar de verdad hay que suscribirse en MT5 o configurar el espejo con una cuenta origen." },
            { title: "Filtros", body: "Riesgo, drawdown, semanas, operaciones, ratio y precio se combinan en la consulta a la base de datos. Las píldoras conservan el resto de filtros." },
            { title: "Espejo real", body: "Con la contraseña de inversor de una cuenta origen, Oryon lee sus posiciones y las replica en tu terminal con lote proporcional y límites de riesgo." },
          ]}
          note="Muchas señales son gratis; las de pago se cobran en MQL5. Un buen historial no elimina el riesgo de ruina: prueba siempre en demo."
        />

        <TelegramPanel />

        <Suspense fallback={<CopySkeleton />}>
          <CopyContent searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}

function CopySkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="h-24 animate-pulse rounded-xl border border-line bg-surface-2/60" />
        <div className="h-24 animate-pulse rounded-xl border border-line bg-surface-2/60" />
        <div className="h-24 animate-pulse rounded-xl border border-line bg-surface-2/60" />
      </div>
      <div className="h-20 animate-pulse rounded-xl border border-line bg-surface-2/60" />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="h-56 animate-pulse rounded-xl border border-line bg-surface-2/60" />
        <div className="h-56 animate-pulse rounded-xl border border-line bg-surface-2/60" />
      </div>
    </div>
  );
}

async function CopyContent({
  searchParams,
}: {
  searchParams: CopySearchParams;
}) {
  const user = await requireUser();
  const params = await searchParams;

  const onlyWinners = params.filtro !== "todas";
  const sort =
    params.orden === "mensual"
      ? "monthly"
      : params.orden === "crecimiento"
        ? "growth"
        : params.orden === "antiguedad"
          ? "weeks"
          : "score";

  const risk =
    typeof params.riesgo === "string" && RISK_LEVELS.has(params.riesgo)
      ? params.riesgo
      : "";
  const minMonthly = numberParam(params.mes, -100, 100000);
  const maxDrawdown = numberParam(params.dd, 0, 100);
  const minWeeks = numberParam(params.semanas, 0, 5000);
  const minTrades = numberParam(params.ops, 0, 1_000_000);
  const minPf = numberParam(params.pf, 0, 100);
  const maxPrice = numberParam(params.precio, 0, 100_000);
  const minSubs = numberParam(params.subs, 0, 1_000_000);

  const winnersWhere = {
    monthlyPct: { gt: 0 },
    weeks: { gte: MIN_WEEKS },
    trades: { gte: MIN_TRADES },
    drawdownPct: { lte: MAX_DRAWDOWN },
    profitFactor: { gte: MIN_PROFIT_FACTOR },
  };

  const conditions: Prisma.CopySignalWhereInput[] = [];
  if (onlyWinners) conditions.push(winnersWhere);
  if (risk) conditions.push({ riskLevel: risk });
  if (minMonthly !== null) conditions.push({ monthlyPct: { gte: minMonthly } });
  if (maxDrawdown !== null)
    conditions.push({ drawdownPct: { lte: maxDrawdown } });
  if (minWeeks !== null) conditions.push({ weeks: { gte: minWeeks } });
  if (minTrades !== null) conditions.push({ trades: { gte: minTrades } });
  if (minPf !== null) conditions.push({ profitFactor: { gte: minPf } });
  if (maxPrice !== null) conditions.push({ priceUsd: { lte: maxPrice } });
  if (minSubs !== null) conditions.push({ subscribers: { gte: minSubs } });

  const where = conditions.length > 0 ? { AND: conditions } : {};
  const activeFilters = conditions.length - (onlyWinners ? 1 : 0);

  const orderBy =
    sort === "monthly"
      ? { monthlyPct: "desc" as const }
      : sort === "growth"
        ? { growthPct: "desc" as const }
        : sort === "weeks"
          ? { weeks: "desc" as const }
          : { score: "desc" as const };

  const sortParam =
    params.orden === "mensual" ||
    params.orden === "crecimiento" ||
    params.orden === "antiguedad"
      ? params.orden
      : undefined;

  const currentQuery: Record<string, string | number | undefined> = {
    filtro: onlyWinners ? undefined : "todas",
    orden: sort === "score" ? undefined : sortParam,
    riesgo: risk || undefined,
    mes: minMonthly ?? undefined,
    dd: maxDrawdown ?? undefined,
    semanas: minWeeks ?? undefined,
    ops: minTrades ?? undefined,
    pf: minPf ?? undefined,
    precio: maxPrice ?? undefined,
    subs: minSubs ?? undefined,
  };

  function href(overrides: Record<string, string | number | undefined>): string {
    const merged = { ...currentQuery, ...overrides };
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(merged)) {
      if (value !== undefined && value !== "") query.set(key, String(value));
    }
    const text = query.toString();
    return text ? `/copy?${text}` : "/copy";
  }

  const [signals, total, candidates, matched, follows, bridge] =
    await Promise.all([
      prisma.copySignal.findMany({
        where,
        orderBy,
        take: 48,
      }),
      prisma.copySignal.count(),
      prisma.copySignal.count({ where: winnersWhere }),
      prisma.copySignal.count({ where }),
      prisma.copyFollow.findMany({
        where: { userId: user.id },
        include: { signal: true },
        orderBy: { updatedAt: "desc" },
        take: 6,
      }),
      loadBridge(),
    ]);

  ensureMirrorRuntime();

  const [mirrorLink, mirrorOrders, mirrorSource] = await Promise.all([
    prisma.mirrorLink.findUnique({ where: { userId: user.id } }),
    prisma.mirrorOrder.findMany({
      where: { link: { userId: user.id } },
      orderBy: { openedAt: "desc" },
      take: 20,
    }),
    sourceHealth().catch(() => null),
  ]);

  const watched = new Set(follows.map((follow) => follow.signalId));
  const lastSync = signals[0]?.lastSeenAt ?? null;

  /* Posiciones que no llevan el magic de un despliegue de Oryon. */
  let external: BridgePosition[] = [];
  if (bridge.ok) {
    const deployments = await prisma.deployment.findMany({
      where: { userId: user.id },
      select: { magic: true },
    });
    const own = new Set(deployments.map((deployment) => deployment.magic));
    external = bridge.positions.filter((position) => !own.has(position.magic));
  }

  return (
    <>
      <section className="grid gap-3 sm:grid-cols-3">
        <article className="card-shadow-sm rounded-xl border border-line bg-surface p-5">
          <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-muted">
            catálogo
          </p>
          <p className="mt-2 font-display text-[30px] leading-none text-ink">
            {total}
          </p>
          <p className="mt-1.5 text-[11px] text-muted">
            señales leídas de MQL5
            {lastSync ? ` · ${formatDateTime(lastSync)}` : ""}
          </p>
        </article>
        <article className="card-shadow-sm rounded-xl border border-line bg-surface p-5">
          <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-muted">
            pasan el filtro
          </p>
          <p className="mt-2 font-display text-[30px] leading-none text-accent">
            {candidates}
          </p>
          <p className="mt-1.5 text-[11px] text-muted">
            ganan este mes y aguantan el riesgo
          </p>
        </article>
        <article className="card-shadow-sm rounded-xl border border-line bg-surface p-5">
          <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-muted">
            tu cuenta
          </p>
          {bridge.ok ? (
            <>
              <p className="mt-2 font-display text-[30px] leading-none text-ink">
                {bridge.account.login}
              </p>
              <p className="mt-1.5 text-[11px] text-muted">
                {bridge.account.server} ·{" "}
                {bridge.account.trade_mode === 0 ? "demo" : "real"} ·{" "}
                {formatNumber(bridge.account.equity)} {bridge.account.currency}
              </p>
            </>
          ) : (
            <>
              <p className="mt-2 font-display text-[30px] leading-none text-down">
                —
              </p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
                Puente de MT5 sin conexión.
              </p>
            </>
          )}
        </article>
      </section>

      <section className="mt-6 rounded-xl border border-accent/25 bg-accent/[0.035] px-5 py-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="font-mono text-[9px] uppercase tracking-[0.22em] text-accent">
              cómo funciona
            </h2>
            <ol className="mt-2 grid gap-x-8 gap-y-1.5 text-[12px] leading-relaxed text-ink/85 sm:grid-cols-3">
              <li>
                <span className="font-mono text-[10px] text-accent">01</span>{" "}
                Elige una señal con buena nota y poco drawdown.
              </li>
              <li>
                <span className="font-mono text-[10px] text-accent">02</span>{" "}
                Apunta su nombre y búscala en MT5: Navegador → Señales.
              </li>
              <li>
                <span className="font-mono text-[10px] text-accent">03</span>{" "}
                Suscríbete una vez. El terminal copia solo; Oryon vigila.
              </li>
            </ol>

            <details className="group mt-3 border-t border-accent/15 pt-3">
              <summary className="cursor-pointer list-none font-mono text-[9px] uppercase tracking-[0.18em] text-accent marker:content-none">
                Guía paso a paso en MetaTrader 5
                <span className="ml-1.5 inline-block transition group-open:rotate-90">
                  ›
                </span>
              </summary>
              <ol className="mt-3 grid gap-2 text-[11.5px] leading-relaxed text-muted">
                <li>
                  <span className="font-mono text-[10px] text-accent">1.</span>{" "}
                  Crea una cuenta en{" "}
                  <Link
                    href="https://www.mql5.com/es"
                    target="_blank"
                    rel="noreferrer noopener"
                    className="text-accent underline decoration-accent/30 underline-offset-2"
                  >
                    mql5.com
                  </Link>{" "}
                  con el mismo correo que usas en MT5. Es gratis.
                </li>
                <li>
                  <span className="font-mono text-[10px] text-accent">2.</span>{" "}
                  En MT5: <strong className="text-ink/80">Herramientas →
                  Opciones → Comunidad</strong> y entra con esa cuenta.
                </li>
                <li>
                  <span className="font-mono text-[10px] text-accent">3.</span>{" "}
                  Abre el <strong className="text-ink/80">Navegador</strong> y
                  pulsa la pestaña <strong className="text-ink/80">Señales</strong>.
                  Busca el nombre exacto de la señal que elegiste.
                </li>
                <li>
                  <span className="font-mono text-[10px] text-accent">4.</span>{" "}
                  Clic derecho → <strong className="text-ink/80">Suscribirse</strong>.
                  Elige tu cuenta demo y confirma. A partir de ahí MT5 replica
                  cada operación del trader.
                </li>
                <li>
                  <span className="font-mono text-[10px] text-accent">5.</span>{" "}
                  Vuelve aquí y pulsa <strong className="text-ink/80">abrir</strong>{" "}
                  en «En seguimiento» para ver la ficha, o revisa las posiciones
                  copiadas en <strong className="text-ink/80">Posiciones
                  externas</strong>.
                </li>
              </ol>
              <p className="mt-3 rounded-lg border border-accent/20 bg-paper/60 px-3 py-2 text-[10.5px] leading-relaxed text-muted">
                Usa siempre una cuenta <strong className="text-ink/80">demo</strong>.
                Algunas señales no admiten demos y otras son de pago: elige una
                <strong className="text-ink/80"> gratis</strong> que permita demo.
                Si no aparece en la lista de MT5, la señal está cerrada a nuevos
                suscriptores.
              </p>
            </details>

          </div>
        </div>
      </section>

      {follows.length > 0 && (
        <section className="mt-8">
          <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            En seguimiento
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {follows.map((follow) => (
              <span
                key={follow.id}
                className="flex items-center gap-2.5 rounded-full border border-line bg-surface px-3.5 py-1.5 text-[11.5px] text-ink"
              >
                <span className="font-mono text-[9px] text-accent">
                  {follow.signal.score.toFixed(0)}
                </span>
                {follow.signal.name}
                <Link
                  href={follow.signal.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="text-[9px] uppercase tracking-[0.12em] text-muted transition hover:text-accent"
                >
                  abrir
                </Link>
              </span>
            ))}
          </div>
        </section>
      )}

      <div className="mt-8 flex flex-col gap-3 border-b border-line pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <FilterPill
            href={href({ filtro: undefined })}
            active={onlyWinners}
            label="Solo ganadoras"
          />
          <FilterPill
            href={href({ filtro: "todas" })}
            active={!onlyWinners}
            label="Todo el catálogo"
          />
          {activeFilters > 0 && (
            <span className="rounded-full border border-accent/30 bg-accent/5 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.14em] text-accent">
              {activeFilters} filtro{activeFilters === 1 ? "" : "s"}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted/60">
            orden
          </span>
          <FilterPill
            href={href({ orden: undefined })}
            active={sort === "score"}
            label="Nota"
          />
          <FilterPill
            href={href({ orden: "mensual" })}
            active={sort === "monthly"}
            label="Mes"
          />
          <FilterPill
            href={href({ orden: "crecimiento" })}
            active={sort === "growth"}
            label="Total"
          />
          <FilterPill
            href={href({ orden: "antiguedad" })}
            active={sort === "weeks"}
            label="Antigüedad"
          />
        </div>
      </div>

      <p className="mt-2 font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted/60">
        {matched} señal{matched === 1 ? "" : "es"} con estos filtros
        {matched > signals.length ? ` · mostrando ${signals.length}` : ""}
      </p>

      <details
        open={activeFilters > 0}
        className="mt-3 rounded-xl border border-line bg-surface"
      >
        <summary className="cursor-pointer list-none px-4 py-3 font-mono text-[10px] uppercase tracking-[0.18em] text-muted transition hover:text-ink">
          Filtrar por riesgo y rentabilidad
          <span className="ml-2 normal-case tracking-normal text-[10.5px] text-muted/60">
            {activeFilters > 0
              ? `${activeFilters} activo${activeFilters === 1 ? "" : "s"}`
              : "opcional"}
          </span>
        </summary>

        <form
          method="get"
          action="/copy"
          className="grid gap-3 border-t border-line/60 px-4 py-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {!onlyWinners && <input type="hidden" name="filtro" value="todas" />}
          {sort !== "score" && sortParam && (
            <input type="hidden" name="orden" value={sortParam} />
          )}

          <FilterField label="Riesgo" help={HELP.copy.risk}>
            <select name="riesgo" defaultValue={risk} className={FIELD_CLASS}>
              <option value="">Cualquiera</option>
              <option value="bajo">Bajo</option>
              <option value="medio">Medio</option>
              <option value="alto">Alto</option>
              <option value="extremo">Extremo</option>
            </select>
          </FilterField>

          <FilterField
            label="Beneficio mínimo este mes (%)"
            help={HELP.copy.monthly}
          >
            <input
              type="number"
              name="mes"
              step="0.5"
              min="-100"
              defaultValue={minMonthly ?? ""}
              placeholder="p. ej. 3"
              className={FIELD_CLASS}
            />
          </FilterField>

          <FilterField label="Drawdown máximo (%)" help={HELP.copy.dd}>
            <input
              type="number"
              name="dd"
              step="1"
              min="0"
              max="100"
              defaultValue={maxDrawdown ?? ""}
              placeholder="p. ej. 20"
              className={FIELD_CLASS}
            />
          </FilterField>

          <FilterField
            label="Antigüedad mínima (semanas)"
            help={HELP.copy.weeks}
          >
            <input
              type="number"
              name="semanas"
              step="1"
              min="0"
              defaultValue={minWeeks ?? ""}
              placeholder="p. ej. 52"
              className={FIELD_CLASS}
            />
          </FilterField>

          <FilterField label="Operaciones mínimas" help={HELP.copy.ops}>
            <input
              type="number"
              name="ops"
              step="50"
              min="0"
              defaultValue={minTrades ?? ""}
              placeholder="p. ej. 300"
              className={FIELD_CLASS}
            />
          </FilterField>

          <FilterField label="Ratio de beneficio mínimo" help={HELP.copy.pf}>
            <input
              type="number"
              name="pf"
              step="0.1"
              min="0"
              defaultValue={minPf ?? ""}
              placeholder="p. ej. 1,3"
              className={FIELD_CLASS}
            />
          </FilterField>

          <FilterField label="Precio máximo (USD/mes)" help={HELP.copy.price}>
            <input
              type="number"
              name="precio"
              step="1"
              min="0"
              defaultValue={maxPrice ?? ""}
              placeholder="0 = gratis"
              className={FIELD_CLASS}
            />
          </FilterField>

          <FilterField label="Suscriptores mínimos" help={HELP.copy.subs}>
            <input
              type="number"
              name="subs"
              step="10"
              min="0"
              defaultValue={minSubs ?? ""}
              placeholder="p. ej. 20"
              className={FIELD_CLASS}
            />
          </FilterField>

          <div className="flex items-end gap-3 sm:col-span-2 lg:col-span-4">
            <button
              type="submit"
              className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90"
            >
              Aplicar filtros
            </button>
            <Link
              href={href({
                riesgo: undefined,
                mes: undefined,
                dd: undefined,
                semanas: undefined,
                ops: undefined,
                pf: undefined,
                precio: undefined,
                subs: undefined,
              })}
              className="rounded-full border border-line px-4 py-2 text-[11.5px] text-muted transition hover:border-accent/40 hover:text-accent"
            >
              Limpiar
            </Link>
          </div>
        </form>
      </details>

      {signals.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-line bg-surface px-8 py-14 text-center">
          <p className="font-display text-[26px] text-ink">
            {total === 0 ? "Todavía no hay catálogo" : "Ninguna pasa el filtro"}
          </p>
          <p className="mx-auto mt-3 max-w-lg text-[13px] leading-[1.8] text-muted">
            {total === 0
              ? "Oryon leerá el listado público de señales de MQL5 y guardará una copia local para puntuarlo. No se descarga ningún dato privado."
              : activeFilters > 0
                ? "Tus filtros son demasiado estrictos ahora mismo. Limpia alguno o prueba con «Todo el catálogo»."
                : "Prueba con «Todo el catálogo» o actualiza los datos: puede que este mes ninguna señal cumpla los mínimos."}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {activeFilters > 0 && (
              <Link
                href={href({
                  riesgo: undefined,
                  mes: undefined,
                  dd: undefined,
                  semanas: undefined,
                  ops: undefined,
                  pf: undefined,
                  precio: undefined,
                  subs: undefined,
                })}
                className="rounded-full border border-accent/40 bg-accent/5 px-4 py-2 text-[11.5px] text-accent transition hover:bg-accent/10"
              >
                Limpiar filtros
              </Link>
            )}
            <CopySyncButton pages={12} label="Leer señales de MQL5" />
            <CopySyncButton
              pages={57}
              label="Leer catálogo completo"
              variant="ghost"
            />
          </div>
          <p className="mt-3 text-[10px] text-muted/70">
            El catálogo completo son 57 páginas y tarda alrededor de un minuto.
          </p>
        </div>
      ) : (
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {signals.map((signal) => {
            const metrics: SignalMetrics = {
              monthlyPct: signal.monthlyPct,
              growthPct: signal.growthPct,
              profitFactor: signal.profitFactor,
              weeks: signal.weeks,
              trades: signal.trades,
              winPct: signal.winPct,
              activityPct: signal.activityPct,
              drawdownPct: signal.drawdownPct,
              subscribers: signal.subscribers,
            };
            const risk = signal.riskLevel || riskLevel(metrics);

            return (
              <article
                key={signal.id}
                className="card-shadow-sm flex min-w-0 flex-col rounded-xl border border-line bg-surface p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-lg border border-accent/25 bg-accent/5">
                      <span className="font-display text-[18px] leading-none text-accent">
                        {signal.score.toFixed(0)}
                      </span>
                      <span className="mt-0.5 font-mono text-[7px] uppercase tracking-[0.1em] text-accent/70">
                        nota
                      </span>
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate font-display text-[20px] leading-tight text-ink">
                        {signal.name}
                      </h3>
                      <p className="mt-1 truncate text-[10.5px] text-muted">
                        {signal.author || "Autor desconocido"} ·{" "}
                        {qualityLabel(signal.score)}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.14em] ${
                      RISK_CLASS[risk] ?? RISK_CLASS.medio
                    }`}
                  >
                    riesgo {risk}
                  </span>
                </div>

                <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-line/60 pt-3">
                  <Metric
                    label="este mes"
                    value={`${signal.monthlyPct >= 0 ? "+" : ""}${formatNumber(signal.monthlyPct, 1)}%`}
                    tone={signal.monthlyPct >= 0 ? "up" : "down"}
                  />
                  <Metric
                    label="drawdown"
                    value={`${formatNumber(signal.drawdownPct, 0)}%`}
                    tone={signal.drawdownPct >= 30 ? "down" : "neutral"}
                  />
                  <Metric
                    label="historial"
                    value={`${signal.weeks} sem`}
                    tone="neutral"
                  />
                  <Metric
                    label="ratio"
                    value={formatNumber(signal.profitFactor, 2)}
                    tone={signal.profitFactor >= 1.2 ? "up" : "neutral"}
                  />
                  <Metric
                    label="operaciones"
                    value={formatNumber(signal.trades, 0)}
                    tone="neutral"
                  />
                  <Metric
                    label="acierto"
                    value={`${formatNumber(signal.winPct, 0)}%`}
                    tone="neutral"
                  />
                </dl>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line/60 pt-3">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[9.5px] uppercase tracking-[0.1em] text-muted/75">
                    <span>
                      total{" "}
                      <span className="text-ink/70">
                        {signal.growthPct >= 0 ? "+" : ""}
                        {formatNumber(signal.growthPct, 0)}%
                      </span>
                    </span>
                    <span>
                      {signal.subscribers} subscriptores
                    </span>
                    <span>
                      {signal.priceUsd > 0
                        ? `${formatNumber(signal.priceUsd, 0)} USD/mes`
                        : "gratis"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <FollowSignalButton
                      signalId={signal.id}
                      watched={watched.has(signal.id)}
                    />
                    <Link
                      href={signal.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="rounded-full bg-accent px-3 py-1 font-mono text-[9px] uppercase tracking-[0.14em] text-paper transition hover:bg-accent/90"
                    >
                      copiar
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <MirrorPanel
        link={
          mirrorLink
            ? {
                enabled: mirrorLink.enabled,
                allowReal: mirrorLink.allowReal,
                riskPct: mirrorLink.riskPct,
                maxPositions: mirrorLink.maxPositions,
                maxDailyLossPct: mirrorLink.maxDailyLossPct,
                lastTickAt: mirrorLink.lastTickAt?.toISOString() ?? null,
                lastError: mirrorLink.lastError,
              }
            : null
        }
        source={
          mirrorSource
            ? {
                ok: true,
                login: mirrorSource.account?.login ?? null,
                server: mirrorSource.account?.server ?? "",
                equity: mirrorSource.account?.equity ?? 0,
                currency: mirrorSource.account?.currency ?? "",
                positions: mirrorSource.positions,
              }
            : {
                ok: false,
                error:
                  "Arranca el segundo puente con npm run mt5:source y revisa .env.source.",
              }
        }
        orders={mirrorOrders.map((order) => ({
          id: order.id,
          sourceTicket: order.sourceTicket,
          symbol: order.symbol,
          side: order.side,
          volume: order.volume,
          destTicket: order.destTicket,
          status: order.status,
          error: order.error,
          openedAt: order.openedAt.toISOString(),
        }))}
      />

      <section className="mt-10 border-t border-line pt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            Posiciones externas en tu cuenta
          </h2>
          {bridge.ok && (
            <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/60">
              {bridge.account.login} · {external.length} ajenas a Oryon
            </span>
          )}
        </div>
        <div className="mt-3 rounded-xl border border-line bg-surface p-4">
          {bridge.ok ? (
            <ExternalPositions
              currency={bridge.account.currency}
              positions={external.map((position) => ({
                ticket: String(position.ticket),
                symbol: position.symbol,
                side: position.type === 0 ? "long" : "short",
                volume: position.volume,
                entryPrice: position.price_open,
                profit: position.profit,
                magic: position.magic,
                openedAt: position.time
                  ? new Date(position.time * 1000).toISOString()
                  : null,
              }))}
            />
          ) : (
            <p className="text-[12px] leading-relaxed text-muted">
              Arranca el puente con{" "}
              <code className="font-mono text-[11px]">npm run mt5:bridge</code> y
              deja MetaTrader 5 abierto para ver aquí lo que copia el terminal.
            </p>
          )}
        </div>
      </section>

      <p className="mt-8 border-t border-line/60 pt-4 text-[10px] leading-relaxed text-muted/70">
        La copia la ejecuta MetaTrader 5 con su servicio de señales: Oryon no
        puede suscribirse por ti ni leer operaciones privadas de otras cuentas.
        Las estadísticas son las que MQL5 publica; un historial bueno no garantiza
        ganar en el futuro y el copy añade deslizamiento y comisiones. Empieza en
        demo y limita la pérdida diaria.
      </p>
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
  tone: "up" | "down" | "neutral";
}) {
  const color =
    tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-ink/85";
  return (
    <div>
      <dt className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-muted/60">
        {label}
      </dt>
      <dd className={`mt-0.5 font-mono text-[12.5px] ${color}`}>{value}</dd>
    </div>
  );
}

function FilterPill({
  href,
  active,
  label,
}: {
  href: string;
  active: boolean;
  label: string;
}) {
  return (
    <Link
      href={href}
      className={
        active
          ? "rounded-full border border-accent/40 bg-accent/5 px-3 py-1 text-[10.5px] text-accent"
          : "rounded-full border border-line px-3 py-1 text-[10.5px] text-muted transition hover:border-accent/30 hover:text-ink"
      }
    >
      {label}
    </Link>
  );
}

const FIELD_CLASS =
  "w-full rounded-lg border border-line bg-paper/60 px-3 py-2 text-[12.5px] text-ink outline-none transition focus:border-accent/60 focus:bg-surface";

function FilterField({
  label,
  help,
  children,
}: {
  label: string;
  help?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex items-center gap-1.5 font-mono text-[8.5px] uppercase tracking-[0.14em] text-muted/70">
        {label}
        {help ? <FieldHelp text={help} label={`Qué es ${label}`} /> : null}
      </span>
      {children}
    </label>
  );
}

async function loadBridge(): Promise<
  | { ok: true; account: BridgeAccount; positions: BridgePosition[] }
  | { ok: false }
> {
  try {
    const account = await Promise.race([
      bridgeAccount(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("timeout")), 3_000),
      ),
    ]);
    return { ok: true, account: account.account, positions: account.positions };
  } catch {
    return { ok: false };
  }
}
