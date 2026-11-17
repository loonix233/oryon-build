import Link from "next/link";
import { Suspense } from "react";
import type { Prisma } from "@prisma/client";
import { Nav } from "@/components/Nav";
import { AppOnlySection } from "@/components/AppOnlySection";
import { CopyRiskPanel } from "@/components/CopyRiskPanel";
import { CopySyncButton } from "@/components/CopySyncButton";
import { ExternalPositions } from "@/components/ExternalPositions";
import { FieldHelp } from "@/components/FieldHelp";
import { FollowSignalButton } from "@/components/FollowSignalButton";
import { PageHelp } from "@/components/PageHelp";
import { TelegramPanel } from "@/components/TelegramPanel";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { HELP } from "@/lib/ui/help";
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
import { getCopyRiskSummary } from "@/lib/copy/risk";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Copy trading") };
}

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

export default async function CopyPage({
  searchParams,
}: {
  searchParams: CopySearchParams;
}) {
  const t = await getT();
  if (process.env.ORYON_DESKTOP_AUTOLOGIN !== "true") {
    return <AppOnlySection title={t("Copy trading")} path="/copy" />;
  }
  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-12">
        <header className="mb-8 flex flex-col gap-5 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
              <span className="h-px w-6 bg-accent/40" />
              {t("copy trading")}
            </p>
            <h1 className="mt-3 font-display text-[38px] leading-none tracking-tight text-ink">
              {t("Los que ganan, ordenados")}
            </h1>
            <p className="mt-3 max-w-2xl text-[13px] leading-[1.8] text-muted">
              {t("El catálogo público de señales de MQL5, leído y puntuado en local. Filtramos por rentabilidad reciente, drawdown, antigüedad y tamaño de muestra: no por un crecimiento acumulado que ya pasó.")}
            </p>
          </div>
          <CopySyncButton />
        </header>

        <PageHelp
          title={t("Copiar a otro trader sin inventos")}
          intro={t("Oryon ordena y puntúa el catálogo público de señales de MQL5. La copia la ejecuta MetaTrader 5, nunca un bot que opere a ciegas.")}
          items={[
            { title: t("Catálogo y nota"), body: t("Cada señal recibe una nota de 0 a 100 con su rentabilidad mensual, drawdown, antigüedad y tamaño de muestra. El historial largo pesa más que un mes de suerte.") },
            { title: t("Seguir no es copiar"), body: t("«Seguir» solo guarda la señal en tu lista. Para copiar de verdad hay que suscribirse en MT5.") },
            { title: t("Filtros"), body: t("Riesgo, drawdown, semanas, operaciones, ratio y precio se combinan en la consulta a la base de datos. Las píldoras conservan el resto de filtros.") },
          ]}
          note={t("Muchas señales son gratis; las de pago se cobran en MQL5. Un buen historial no elimina el riesgo de ruina: prueba siempre en demo.")}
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
  const t = await getT();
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

  const [signals, total, candidates, matched, follows, bridge, copyRisk] =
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
      getCopyRiskSummary(user.id),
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
            {t("catálogo")}
          </p>
          <p className="mt-2 font-display text-[30px] leading-none text-ink">
            {total}
          </p>
          <p className="mt-1.5 text-[11px] text-muted">
            {t("señales leídas de MQL5")}
            {lastSync ? ` · ${formatDateTime(lastSync)}` : ""}
          </p>
        </article>
        <article className="card-shadow-sm rounded-xl border border-line bg-surface p-5">
          <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-muted">
            {t("pasan el filtro")}
          </p>
          <p className="mt-2 font-display text-[30px] leading-none text-accent">
            {candidates}
          </p>
          <p className="mt-1.5 text-[11px] text-muted">
            {t("ganan este mes y aguantan el riesgo")}
          </p>
        </article>
        <article className="card-shadow-sm rounded-xl border border-line bg-surface p-5">
          <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-muted">
            {t("tu cuenta")}
          </p>
          {bridge.ok ? (
            <>
              <p className="mt-2 font-display text-[30px] leading-none text-ink">
                {bridge.account.login}
              </p>
              <p className="mt-1.5 text-[11px] text-muted">
                {bridge.account.server} ·{" "}
                {bridge.account.trade_mode === 0 ? t("demo") : t("real")} ·{" "}
                {formatNumber(bridge.account.equity)} {bridge.account.currency}
              </p>
            </>
          ) : (
            <>
              <p className="mt-2 font-display text-[30px] leading-none text-down">
                —
              </p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
                {t("Puente de MT5 sin conexión.")}
              </p>
            </>
          )}
        </article>
      </section>

      <CopyRiskPanel initial={copyRisk} />

      <section className="mt-6 rounded-xl border border-accent/25 bg-accent/[0.035] px-5 py-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="font-mono text-[9px] uppercase tracking-[0.22em] text-accent">
              {t("cómo funciona")}
            </h2>
            <ol className="mt-2 grid gap-x-8 gap-y-1.5 text-[12px] leading-relaxed text-ink/85 sm:grid-cols-3">
              <li>
                <span className="font-mono text-[10px] text-accent">01</span>{" "}
                {t("Elige una señal con buena nota y poco drawdown.")}
              </li>
              <li>
                <span className="font-mono text-[10px] text-accent">02</span>{" "}
                {t("Apunta su nombre y búscala en MT5: Navegador → Señales.")}
              </li>
              <li>
                <span className="font-mono text-[10px] text-accent">03</span>{" "}
                {t("Suscríbete una vez. El terminal copia solo; Oryon vigila.")}
              </li>
            </ol>

            <details className="group mt-3 border-t border-accent/15 pt-3">
              <summary className="cursor-pointer list-none font-mono text-[9px] uppercase tracking-[0.18em] text-accent marker:content-none">
                {t("Guía paso a paso en MetaTrader 5")}
                <span className="ml-1.5 inline-block transition group-open:rotate-90">
                  ›
                </span>
              </summary>
              <ol className="mt-3 grid gap-2 text-[11.5px] leading-relaxed text-muted">
                <li>
                  <span className="font-mono text-[10px] text-accent">1.</span>{" "}
                  {t("Crea una cuenta en")}{" "}
                  <Link
                    href="https://www.mql5.com/es"
                    target="_blank"
                    rel="noreferrer noopener"
                    className="text-accent underline decoration-accent/30 underline-offset-2"
                  >
                    {t("mql5.com")}
                  </Link>{" "}
                  {t("con el mismo correo que usas en MT5. Es gratis.")}
                </li>
                <li>
                  <span className="font-mono text-[10px] text-accent">2.</span>{" "}
                  {t("En MT5:")} <strong className="text-ink/80">{t("Herramientas → Opciones → Comunidad")}</strong> {t("y entra con esa cuenta.")}
                </li>
                <li>
                  <span className="font-mono text-[10px] text-accent">3.</span>{" "}
                  {t("Abre el")} <strong className="text-ink/80">{t("Navegador")}</strong> {t("y pulsa la pestaña")} <strong className="text-ink/80">{t("Señales")}</strong>{t(". Busca el nombre exacto de la señal que elegiste.")}
                </li>
                <li>
                  <span className="font-mono text-[10px] text-accent">4.</span>{" "}
                  {t("Clic derecho →")} <strong className="text-ink/80">{t("Suscribirse")}</strong>{t(". Elige tu cuenta demo y confirma. A partir de ahí MT5 replica cada operación del trader.")}
                </li>
                <li>
                  <span className="font-mono text-[10px] text-accent">5.</span>{" "}
                  {t("Vuelve aquí y pulsa")} <strong className="text-ink/80">{t("abrir")}</strong>{" "}
                  {t("en «En seguimiento» para ver la ficha, o revisa las posiciones copiadas en")} <strong className="text-ink/80">{t("Posiciones externas")}</strong>.
                </li>
              </ol>
              <p className="mt-3 rounded-lg border border-accent/20 bg-paper/60 px-3 py-2 text-[10.5px] leading-relaxed text-muted">
                {t("Usa siempre una cuenta")} <strong className="text-ink/80">{t("demo")}</strong>{t(". Algunas señales no admiten demos y otras son de pago: elige una")}
                <strong className="text-ink/80"> {t("gratis")}</strong> {t("que permita demo. Si no aparece en la lista de MT5, la señal está cerrada a nuevos suscriptores.")}
              </p>
            </details>

          </div>
        </div>
      </section>

      {follows.length > 0 && (
        <section className="mt-8">
          <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            {t("En seguimiento")}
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
                  {t("abrir")}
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
            label={t("Solo ganadoras")}
          />
          <FilterPill
            href={href({ filtro: "todas" })}
            active={!onlyWinners}
            label={t("Todo el catálogo")}
          />
          {activeFilters > 0 && (
            <span className="rounded-full border border-accent/30 bg-accent/5 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.14em] text-accent">
              {activeFilters}{" "}
              {activeFilters === 1 ? t("filtro") : t("filtros")}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted/60">
            {t("orden")}
          </span>
          <FilterPill
            href={href({ orden: undefined })}
            active={sort === "score"}
            label={t("Nota")}
          />
          <FilterPill
            href={href({ orden: "mensual" })}
            active={sort === "monthly"}
            label={t("Mes")}
          />
          <FilterPill
            href={href({ orden: "crecimiento" })}
            active={sort === "growth"}
            label={t("Total")}
          />
          <FilterPill
            href={href({ orden: "antiguedad" })}
            active={sort === "weeks"}
            label={t("Antigüedad")}
          />
        </div>
      </div>

      <p className="mt-2 font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted/60">
        {matched} {t("señal")}{matched === 1 ? "" : "es"} {t("con estos filtros")}
        {matched > signals.length ? ` · mostrando ${signals.length}` : ""}
      </p>

      <details
        open={activeFilters > 0}
        className="mt-3 rounded-xl border border-line bg-surface"
      >
        <summary className="cursor-pointer list-none px-4 py-3 font-mono text-[10px] uppercase tracking-[0.18em] text-muted transition hover:text-ink">
          {t("Filtrar por riesgo y rentabilidad")}
          <span className="ml-2 normal-case tracking-normal text-[10.5px] text-muted/60">
            {activeFilters > 0
              ? `${activeFilters} ${activeFilters === 1 ? t("activo") : t("activos")}`
              : t("opcional")}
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

          <FilterField label={t("Riesgo")} help={HELP.copy.risk}>
            <select name="riesgo" defaultValue={risk} className={FIELD_CLASS}>
              <option value="">{t("Cualquiera")}</option>
              <option value="bajo">{t("Bajo")}</option>
              <option value="medio">{t("Medio")}</option>
              <option value="alto">{t("Alto")}</option>
              <option value="extremo">{t("Extremo")}</option>
            </select>
          </FilterField>

          <FilterField
            label={t("Beneficio mínimo este mes (%)")}
            help={HELP.copy.monthly}
          >
            <input
              type="number"
              name="mes"
              step="0.5"
              min="-100"
              defaultValue={minMonthly ?? ""}
              placeholder={t("p. ej. 3")}
              className={FIELD_CLASS}
            />
          </FilterField>

          <FilterField label={t("Drawdown máximo (%)")} help={HELP.copy.dd}>
            <input
              type="number"
              name="dd"
              step="1"
              min="0"
              max="100"
              defaultValue={maxDrawdown ?? ""}
              placeholder={t("p. ej. 20")}
              className={FIELD_CLASS}
            />
          </FilterField>

          <FilterField
            label={t("Antigüedad mínima (semanas)")}
            help={HELP.copy.weeks}
          >
            <input
              type="number"
              name="semanas"
              step="1"
              min="0"
              defaultValue={minWeeks ?? ""}
              placeholder={t("p. ej. 52")}
              className={FIELD_CLASS}
            />
          </FilterField>

          <FilterField label={t("Operaciones mínimas")} help={HELP.copy.ops}>
            <input
              type="number"
              name="ops"
              step="50"
              min="0"
              defaultValue={minTrades ?? ""}
              placeholder={t("p. ej. 300")}
              className={FIELD_CLASS}
            />
          </FilterField>

          <FilterField label={t("Ratio de beneficio mínimo")} help={HELP.copy.pf}>
            <input
              type="number"
              name="pf"
              step="0.1"
              min="0"
              defaultValue={minPf ?? ""}
              placeholder={t("p. ej. 1,3")}
              className={FIELD_CLASS}
            />
          </FilterField>

          <FilterField label={t("Precio máximo (USD/mes)")} help={HELP.copy.price}>
            <input
              type="number"
              name="precio"
              step="1"
              min="0"
              defaultValue={maxPrice ?? ""}
              placeholder={t("0 = gratis")}
              className={FIELD_CLASS}
            />
          </FilterField>

          <FilterField label={t("Suscriptores mínimos")} help={HELP.copy.subs}>
            <input
              type="number"
              name="subs"
              step="10"
              min="0"
              defaultValue={minSubs ?? ""}
              placeholder={t("p. ej. 20")}
              className={FIELD_CLASS}
            />
          </FilterField>

          <div className="flex items-end gap-3 sm:col-span-2 lg:col-span-4">
            <button
              type="submit"
              className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90"
            >
              {t("Aplicar filtros")}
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
              {t("Limpiar")}
            </Link>
          </div>
        </form>
      </details>

      {signals.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-line bg-surface px-8 py-14 text-center">
          <p className="font-display text-[26px] text-ink">
            {total === 0
              ? t("Todavía no hay catálogo")
              : t("Ninguna pasa el filtro")}
          </p>
          <p className="mx-auto mt-3 max-w-lg text-[13px] leading-[1.8] text-muted">
            {total === 0
              ? t(
                  "Oryon leerá el listado público de señales de MQL5 y guardará una copia local para puntuarlo. No se descarga ningún dato privado.",
                )
              : activeFilters > 0
                ? t(
                    "Tus filtros son demasiado estrictos ahora mismo. Limpia alguno o prueba con «Todo el catálogo».",
                  )
                : t(
                    "Prueba con «Todo el catálogo» o actualiza los datos: puede que este mes ninguna señal cumpla los mínimos.",
                  )}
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
                {t("Limpiar filtros")}
              </Link>
            )}
            <CopySyncButton pages={12} label={t("Leer señales de MQL5")} />
            <CopySyncButton
              pages={57}
              label={t("Leer catálogo completo")}
              variant="ghost"
            />
          </div>
          <p className="mt-3 text-[10px] text-muted/70">
            {t("El catálogo completo son 57 páginas y tarda alrededor de un minuto.")}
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
                        {t("nota")}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate font-display text-[20px] leading-tight text-ink">
                        {signal.name}
                      </h3>
                      <p className="mt-1 truncate text-[10.5px] text-muted">
                        {signal.author || t("Autor desconocido")} ·{" "}
                        {qualityLabel(signal.score)}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.14em] ${
                      RISK_CLASS[risk] ?? RISK_CLASS.medio
                    }`}
                  >
                    {t("riesgo")} {risk}
                  </span>
                </div>

                <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-line/60 pt-3">
                  <Metric
                    label={t("este mes")}
                    value={`${signal.monthlyPct >= 0 ? "+" : ""}${formatNumber(signal.monthlyPct, 1)}%`}
                    tone={signal.monthlyPct >= 0 ? "up" : "down"}
                  />
                  <Metric
                    label={t("drawdown")}
                    value={`${formatNumber(signal.drawdownPct, 0)}%`}
                    tone={signal.drawdownPct >= 30 ? "down" : "neutral"}
                  />
                  <Metric
                    label={t("historial")}
                    value={`${signal.weeks} sem`}
                    tone="neutral"
                  />
                  <Metric
                    label={t("ratio")}
                    value={formatNumber(signal.profitFactor, 2)}
                    tone={signal.profitFactor >= 1.2 ? "up" : "neutral"}
                  />
                  <Metric
                    label={t("operaciones")}
                    value={formatNumber(signal.trades, 0)}
                    tone="neutral"
                  />
                  <Metric
                    label={t("acierto")}
                    value={`${formatNumber(signal.winPct, 0)}%`}
                    tone="neutral"
                  />
                </dl>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line/60 pt-3">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[9.5px] uppercase tracking-[0.1em] text-muted/75">
                    <span>
                      {t("total")}{" "}
                      <span className="text-ink/70">
                        {signal.growthPct >= 0 ? "+" : ""}
                        {formatNumber(signal.growthPct, 0)}%
                      </span>
                    </span>
                    <span>
                      {signal.subscribers} {t("subscriptores")}
                    </span>
                    <span>
                      {signal.priceUsd > 0
                        ? `${formatNumber(signal.priceUsd, 0)} USD/mes`
                        : t("gratis")}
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
                      {t("copiar")}
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <section className="mt-10 border-t border-line pt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            {t("Posiciones externas en tu cuenta")}
          </h2>
          {bridge.ok && (
            <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/60">
              {bridge.account.login} · {external.length} {t("ajenas a Oryon")}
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
              {t("Arranca el puente con")}{" "}
              <code className="font-mono text-[11px]">{t("npm run mt5:bridge")}</code> {t("y deja MetaTrader 5 abierto para ver aquí lo que copia el terminal.")}
            </p>
          )}
        </div>
      </section>

      <p className="mt-8 border-t border-line/60 pt-4 text-[10px] leading-relaxed text-muted/70">
        {t("La copia la ejecuta MetaTrader 5 con su servicio de señales: Oryon no puede suscribirse por ti ni leer operaciones privadas de otras cuentas. Las estadísticas son las que MQL5 publica; un historial bueno no garantiza ganar en el futuro y el copy añade deslizamiento y comisiones. Empieza en demo y limita la pérdida diaria.")}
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

async function FilterField({
  label,
  help,
  children,
}: {
  label: string;
  help?: string;
  children: React.ReactNode;
}) {
  const t = await getT();

  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex items-center gap-1.5 font-mono text-[8.5px] uppercase tracking-[0.14em] text-muted/70">
        {label}
        {help ? <FieldHelp text={help} label={`${t("Qué es")} ${label}`} /> : null}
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
