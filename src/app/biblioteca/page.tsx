import Link from "next/link";
import { connection } from "next/server";
import { Nav } from "@/components/Nav";
import { PageHelp } from "@/components/PageHelp";
import { PublicStrategyCard } from "@/components/PublicStrategyCard";
import { PublishStrategyList } from "@/components/PublishStrategyList";
import { getSessionUser } from "@/lib/auth/session";
import { getT } from "@/lib/i18n/server";
import { getPublicationState } from "@/lib/library/publish";
import {
  listPublicStrategies,
  type LibrarySort,
} from "@/lib/library/strategies";
import { getStrategySummaries } from "@/lib/persistence/queries";
import { seoMetadata } from "@/lib/seo/metadata";

export const instant = false;

export async function generateMetadata() {
  const t = await getT();
  return seoMetadata({
    path: "/biblioteca",
    title: t("Biblioteca pública de estrategias"),
    description: t(
      "Explora estrategias de trading publicadas por la comunidad de Oryon: mercado, temporalidad, métricas y clonación en un clic.",
    ),
    eyebrow: "biblioteca",
  });
}

const SORTS: Array<{ value: LibrarySort; label: string }> = [
  { value: "ranking", label: "Ranking Oryon" },
  { value: "recent", label: "Más recientes" },
  { value: "return", label: "Mejor retorno" },
  { value: "drawdown", label: "Menor drawdown" },
  { value: "clones", label: "Más clonadas" },
];

function text(value: string | string[] | undefined): string {
  return typeof value === "string" ? value : "";
}

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string | string[];
    market?: string | string[];
    timeframe?: string | string[];
    tag?: string | string[];
    sort?: string | string[];
  }>;
}) {
  await connection();
  const t = await getT();
  const params = await searchParams;
  const desktop = process.env.ORYON_DESKTOP_AUTOLOGIN === "true";
  const query = text(params.q);
  const market = text(params.market);
  const timeframe = text(params.timeframe);
  const tag = text(params.tag);
  const sort = (SORTS.some((option) => option.value === text(params.sort))
    ? text(params.sort)
    : "ranking") as LibrarySort;

  const strategies = await listPublicStrategies({
    query,
    market,
    timeframe,
    tag,
    sort,
  });

  const user = await getSessionUser();
  const publishEnabled = !desktop;
  const myStrategies =
    user && publishEnabled ? await getStrategySummaries(user.id) : [];

  let myStrategyItems: Array<{
    id: string;
    name: string;
    versionId: string | null;
    isPublic: boolean;
  }> = [];

  if (user && publishEnabled) {
    const userId = user.id;
    myStrategyItems = await Promise.all(
      myStrategies.map(async (strategy) => {
        const versionId = strategy.latestVersion?.id ?? null;
        const publication = versionId
          ? await getPublicationState(userId, strategy.id, versionId)
          : null;
        return {
          id: strategy.id,
          name: strategy.name,
          versionId,
          isPublic: publication?.isPublic ?? false,
        };
      }),
    );
  }

  const tagCounts = new Map<string, number>();
  for (const strategy of strategies) {
    for (const value of strategy.tags) {
      tagCounts.set(value, (tagCounts.get(value) ?? 0) + 1);
    }
  }
  const popularTags = [...tagCounts.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, 12);

  return (
    <>
      <Nav />

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-12">
        <header className="mb-8 flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
              <span className="h-px w-6 bg-accent/40" />
              {t("biblioteca pública")}
            </p>
            <h1 className="mt-3 font-display text-[38px] leading-none tracking-tight text-ink">
              {t("Estrategias para explorar")}
            </h1>
            <p className="mt-3 max-w-2xl text-[13px] leading-[1.8] text-muted">
              {t(
                "Fichas públicas con mercado, temporalidad, etiquetas y métricas del último backtest. Clona una estrategia en tu laboratorio y pruébala con tus propios datos.",
              )}
            </p>
          </div>
          <Link
            href={
              desktop
                ? "https://oryon-six.vercel.app/biblioteca"
                : "#publicar"
            }
            className="self-start rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent sm:self-auto"
          >
            {desktop ? t("Publicar en la web") : t("Publicar la mía")}
          </Link>
        </header>

        {desktop ? (
          <p className="mb-6 rounded-xl border border-accent/25 bg-accent/[0.04] px-4 py-3 text-[11.5px] leading-relaxed text-muted">
            {t(
              "En la app puedes explorar y clonar la biblioteca pública. Para publicar tu estrategia, hazlo desde oryonai.es.",
            )}
          </p>
        ) : (
          <PublicarSection
            loggedIn={Boolean(user)}
            strategies={myStrategyItems}
          />
        )}

        <PageHelp
          title={t("Un escaparate, no una promesa de rentabilidad")}
          intro={t(
            "El ranking ordena por retorno ajustado por drawdown y tamaño de muestra. Es una forma transparente de ordenar, no una recomendación de inversión.",
          )}
          items={[
            {
              title: t("Clonar"),
              body: t(
                "Si tienes sesión, la estrategia se copia a tu biblioteca como una versión nueva. Si no, se abre un borrador en el laboratorio.",
              ),
            },
            {
              title: t("Sin cuenta del autor"),
              body: t(
                "Solo se muestra el nombre público y la bio. Nunca el correo, la sesión ni las credenciales del autor.",
              ),
            },
            {
              title: t("Métricas honestas"),
              body: t(
                "Las cifras vienen del último backtest guardado. Si no hay backtest, la ficha lo indica en vez de inventar números.",
              ),
            },
            {
              title: t("Etiquetas"),
              body: t(
                "Se combinan las etiquetas del autor con otras automáticas: mercado, temporalidad, dirección, indicadores y riesgo.",
              ),
            },
          ]}
          note={t(
            "Antes de operar con una estrategia clonada, pásala por backtest, walk-forward y demo. La biblioteca no ejecuta nada por ti.",
          )}
        />

        <form
          method="get"
          className="mt-5 flex flex-wrap items-end gap-2 rounded-xl border border-line bg-surface p-4"
        >
          <label className="flex min-w-[220px] flex-1 flex-col gap-1.5">
            <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
              {t("buscar")}
            </span>
            <input
              name="q"
              defaultValue={query}
              placeholder={t("Nombre, autor o etiqueta")}
              className="rounded-lg border border-line bg-paper px-3 py-2 text-[12px] text-ink outline-none focus:border-accent/50"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
              {t("mercado")}
            </span>
            <select
              name="market"
              defaultValue={market}
              className="rounded-lg border border-line bg-paper px-3 py-2 text-[12px] text-ink outline-none focus:border-accent/50"
            >
              <option value="">{t("Todos")}</option>
              <option value="forex">Forex</option>
              <option value="crypto">{t("Cripto")}</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
              {t("temporalidad")}
            </span>
            <select
              name="timeframe"
              defaultValue={timeframe}
              className="rounded-lg border border-line bg-paper px-3 py-2 text-[12px] text-ink outline-none focus:border-accent/50"
            >
              <option value="">{t("Todas")}</option>
              {["1m", "5m", "15m", "1h", "4h", "1d"].map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
              {t("ordenar")}
            </span>
            <select
              name="sort"
              defaultValue={sort}
              className="rounded-lg border border-line bg-paper px-3 py-2 text-[12px] text-ink outline-none focus:border-accent/50"
            >
              {SORTS.map((option) => (
                <option key={option.value} value={option.value}>
                  {t(option.label)}
                </option>
              ))}
            </select>
          </label>
          {tag && <input type="hidden" name="tag" value={tag} />}
          <button
            type="submit"
            className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90"
          >
            {t("Filtrar")}
          </button>
        </form>

        {popularTags.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <Link
              href="/biblioteca"
              className={`rounded-full border px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.1em] transition ${
                tag
                  ? "border-line text-muted hover:text-ink"
                  : "border-accent/40 bg-accent/10 text-accent"
              }`}
            >
              {t("Todas")}
            </Link>
            {popularTags.map(([value, count]) => (
              <Link
                key={value}
                href={`/biblioteca?tag=${encodeURIComponent(value)}`}
                className={`rounded-full border px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.1em] transition ${
                  tag === value
                    ? "border-accent/40 bg-accent/10 text-accent"
                    : "border-line text-muted hover:text-ink"
                }`}
              >
                {value} <span className="text-muted/50">{count}</span>
              </Link>
            ))}
          </div>
        )}

        <div className="mt-5 flex items-baseline justify-between gap-2 border-b border-line pb-3">
          <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            {t("resultados")}
          </h2>
          <span className="font-mono text-[10px] text-muted/60">
            {strategies.length} {t("estrategias")}
          </span>
        </div>

        {strategies.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-line bg-surface px-8 py-14 text-center">
            <p className="font-display text-[26px] text-ink">
              {t("Todavía no hay estrategias públicas con este filtro")}
            </p>
            <p className="mx-auto mt-2 max-w-md text-[12.5px] leading-relaxed text-muted">
              {t(
                "Prueba a quitar filtros o publica una de tus estrategias desde su ficha.",
              )}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <Link
                href="/biblioteca"
                className="rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
              >
                {t("Ver todo")}
              </Link>
              <Link
                href="/strategies"
                className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90"
              >
                {t("Publicar una estrategia")}
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {strategies.map((strategy) => (
              <PublicStrategyCard
                key={strategy.id}
                strategy={strategy}
                t={t}
              />
            ))}
          </div>
        )}

        <p className="mt-8 text-center font-mono text-[9px] uppercase tracking-[0.14em] text-muted/60">
          {t(
            "Ranking Oryon = retorno / drawdown, ajustado por número de operaciones. No es asesoramiento financiero.",
          )}
        </p>
      </main>
    </>
  );
}

async function PublicarSection({
  loggedIn,
  strategies,
}: {
  loggedIn: boolean;
  strategies: Array<{
    id: string;
    name: string;
    versionId: string | null;
    isPublic: boolean;
  }>;
}) {
  const t = await getT();

  return (
    <section
      id="publicar"
      className="mb-8 scroll-mt-24 rounded-2xl border border-accent/25 bg-accent/[0.035] p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-accent">
            {t("biblioteca pública")}
          </p>
          <h2 className="mt-1 font-display text-[24px] leading-tight text-ink">
            {t("Publica tu estrategia")}
          </h2>
          <p className="mt-1.5 text-[12px] leading-[1.75] text-muted">
            {t(
              "Guarda una estrategia en el laboratorio y publícala desde su ficha. Eliges la versión, el título, el resumen y las etiquetas; tu correo y tu cuenta no se publican.",
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {loggedIn ? (
            <Link
              href="/lab"
              className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90"
            >
              {t("Crear en el laboratorio")}
            </Link>
          ) : (
            <>
              <Link
                href="/login?next=/biblioteca"
                className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90"
              >
                {t("Inicia sesión para publicar")}
              </Link>
              <Link
                href="/register?next=/biblioteca"
                className="rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
              >
                {t("Crear una cuenta")}
              </Link>
            </>
          )}
        </div>
      </div>

      {loggedIn ? (
        strategies.length > 0 ? (
          <PublishStrategyList strategies={strategies} />
        ) : (
          <p className="mt-4 text-[12px] text-muted">
            {t("Todavía no hay estrategias guardadas")}.{" "}
            <Link href="/lab" className="text-accent hover:underline">
              {t("Crear en el laboratorio")}
            </Link>
          </p>
        )
      ) : null}
    </section>
  );
}
