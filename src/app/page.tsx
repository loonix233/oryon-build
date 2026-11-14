import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Nav } from "@/components/Nav";
import { PageHelp } from "@/components/PageHelp";
import { HeroPreview } from "@/components/HeroPreview";
import { DemoServer } from "@/components/demo/DemoServer";
import { getT } from "@/lib/i18n/server";
import { seoMetadata } from "@/lib/seo/metadata";

const pillars = [
  {
    number: "01",
    title: "Constructor",
    body: "Cada estrategia es una definición estructurada: indicadores, condiciones y riesgo. Editable, versionable y comparable.",
  },
  {
    number: "02",
    title: "IA",
    body: "La IA propone la definición. Tú la revisas en el editor visual y el motor la valida de forma determinista.",
  },
  {
    number: "03",
    title: "Laboratorio",
    body: "Backtesting con costes, curva de equity, drawdown y métricas separadas. Sin puntuaciones mágicas.",
  },
];

const capabilities = [
  "Formato de estrategia único y validado con esquema",
  "Motor de backtest determinista con costes reales",
  "Versiones inmutables: editar nunca sobrescribe",
  "Métricas separadas: drawdown, Sharpe, profit factor",
  "Forex y cripto desde el primer día",
  "Ejecución real solo con permiso explícito",
];

const guarantees = [
  { label: "Reproducible", value: "mismos datos, mismo resultado" },
  { label: "Transparente", value: "cada coste, a la vista" },
  { label: "Sin humo", value: "cero promesas de rentabilidad" },
];

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return seoMetadata({
    path: "/",
    title: t("Forja estrategias y mídelas antes de operar"),
    description: t(
      "Constructor de estrategias, backtest determinista, cartera multi-símbolo, centro de riesgo y ejecución local con MetaTrader 5. Prueba una demo real sin registro.",
    ),
    eyebrow: "Oryon",
  });
}

export default function Home() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeContent />
    </Suspense>
  );
}

async function HomeContent() {
  const t = await getT();

  return (
    <>
      <Nav />

      <main className="flex-1">
        {/* Hero */}
        <section className="hero-glow relative overflow-hidden border-b border-line/70">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-16 px-6 pb-24 pt-20 lg:grid-cols-[1.05fr_0.95fr] lg:pb-28 lg:pt-24">
            <div>
              <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
                <span className="h-px w-7 bg-accent/40" />
                {t("MVP · forex y cripto")}
              </p>

              <h1 className="mt-7 text-balance font-display text-[54px] leading-[0.98] tracking-[-0.02em] text-ink sm:text-[72px]">
                {t("Forja estrategias.")}
                <br />
                <span className="italic text-accent">{t("Mídelas")}</span>{" "}
                {t("antes de creértelas.")}
              </h1>

              <p className="mt-7 max-w-md text-pretty text-[15px] leading-[1.75] text-muted">
                {t("Oryon reúne el constructor de estrategias y el laboratorio de backtesting en un solo lugar. La IA propone, el editor visual ajusta y el motor comprueba.")}
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-3">
                <Link
                  href="/lab"
                  className="rounded-full bg-accent px-6 py-2.5 text-[13px] font-medium text-paper transition hover:bg-accent/90"
                >
                  {t("Probar en el laboratorio")}
                </Link>
                <a
                  href="#demo"
                  className="rounded-full border border-line bg-surface px-6 py-2.5 text-[13px] text-ink/80 transition hover:border-ink/25 hover:text-ink"
                >
                  {t("Ver la demo")}
                </a>
                <Link
                  href="/empezar"
                  className="text-[12px] text-muted underline decoration-line underline-offset-4 transition hover:text-ink"
                >
                  {t("Empezar en 5 pasos")}
                </Link>
                <Link
                  href="/biblioteca"
                  className="text-[12px] text-muted underline decoration-line underline-offset-4 transition hover:text-ink"
                >
                  {t("Explorar biblioteca")}
                </Link>
              </div>

              <p className="mt-4 text-[12px] text-muted">
                <Link
                  href="/descargar"
                  className="font-medium text-accent transition hover:underline"
                >
                  {t("Descargar Oryon para Windows")} →
                </Link>
              </p>

              <p className="mt-7 font-mono text-[10px] tracking-[0.14em] text-muted/80">
                {t("Ejecución local opcional · MetaTrader 5 vía puente")}
              </p>
            </div>

            <div id="demo" className="scroll-mt-24">
              <Suspense fallback={<HeroPreview />}>
                <DemoServer />
              </Suspense>
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-6 pt-10">
          <PageHelp
            title={t("Qué puedes hacer en Oryon")}
            intro={t("Cuatro piezas que comparten el mismo formato de estrategia: lo que pruebas, lo que guardas y lo que opera es siempre lo mismo.")}
            items={[
              { title: t("Laboratorio"), body: t("Construye la estrategia, pásale un backtest con costes y comprueba su robustez con walk-forward y sensibilidad.") },
              { title: t("Biblioteca"), body: t("Cada guardado crea una versión inmutable. Compara dos versiones y despliega la que aguante los datos.") },
              { title: t("Operar"), body: t("Conecta MetaTrader 5 por el puente local y deja que el motor abra y cierre por ti, en demo o en real con permiso explícito.") },
              { title: t("Copy trading"), body: t("Ordena señales públicas de MQL5 o replica una cuenta origen con su contraseña de inversor. Los límites de riesgo son tuyos.") },
            ]}
            note={t("Oryon no promete rentabilidad: mide, ejecuta lo que le pides y deja rastro de cada decisión. Empieza siempre en demo.")}
          />
        </section>

        {/* Garantías */}
        <section className="border-b border-line/70 bg-surface/60">
          <div className="mx-auto grid w-full max-w-6xl grid-cols-1 divide-y divide-line/70 px-6 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {guarantees.map((item) => (
              <div key={item.label} className="py-5 sm:px-6 sm:first:pl-0">
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-accent-2/80">
                  {t(item.label)}
                </p>
                <p className="mt-1 text-[13px] text-ink/75">{t(item.value)}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Pilares */}
        <section className="mx-auto w-full max-w-6xl px-6 py-20">
          <div className="mb-10 flex items-end justify-between">
            <h2 className="font-display text-[34px] leading-none text-ink">
              {t("Tres piezas, un flujo")}
            </h2>
            <span className="hidden font-mono text-[10px] uppercase tracking-[0.22em] text-muted sm:block">
              {t("describe → ajusta → mide")}
            </span>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {pillars.map((pillar) => (
              <article
                key={pillar.number}
                className="card-shadow-sm group rounded-xl border border-line bg-surface p-6 transition duration-200 hover:-translate-y-0.5 hover:border-accent/30"
              >
                <div className="flex items-center justify-between">
                  <p className="font-mono text-[10px] tracking-[0.3em] text-muted/70">
                    {pillar.number}
                  </p>
                  <span className="h-1.5 w-1.5 rounded-full bg-accent-2/50 transition group-hover:bg-accent-2" />
                </div>
                <h3 className="mt-6 font-display text-[26px] leading-none text-ink">
                  {t(pillar.title)}
                </h3>
                <p className="mt-3 text-[13.5px] leading-[1.75] text-muted">
                  {t(pillar.body)}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="mx-auto w-full max-w-6xl px-6 pb-20">
          <div className="relative overflow-hidden rounded-2xl bg-accent px-8 py-14 sm:px-12">
            <div
              aria-hidden
              className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-white/10 blur-2xl"
            />
            <div className="relative flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-lg">
                <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-paper/60">
                  {t("empieza en un minuto")}
                </p>
                <h2 className="mt-4 font-display text-[38px] leading-[1.05] text-paper sm:text-[44px]">
                  {t("El motor ya está listo.")}
                  <br />
                  <span className="italic text-paper/80">{t("Falta tu estrategia.")}</span>
                </h2>
                <p className="mt-4 max-w-md text-[13.5px] leading-[1.75] text-paper/70">
                  {t("Elige un preset, ajusta los parámetros y ejecuta el backtest. Sin registro, sin tarjeta, sin promesas.")}
                </p>
              </div>

              <Link
                href="#demo"
                className="self-start rounded-full bg-paper px-7 py-3 text-[13px] font-medium text-accent transition hover:bg-white"
              >
                {t("Probar la demo")}
              </Link>
            </div>
          </div>
        </section>

        {/* Capacidades */}
        <section className="border-t border-line/70 bg-surface/60">
          <div className="mx-auto grid w-full max-w-6xl gap-12 px-6 py-20 md:grid-cols-[300px_minmax(0,1fr)]">
            <div>
              <h2 className="font-display text-[34px] leading-[1.05] text-ink">
                {t("Lo que el MVP")}
                <br />
                <span className="italic text-accent">{t("sí")}</span> {t("hace")}
              </h2>
              <p className="mt-4 max-w-[250px] text-[13px] leading-[1.75] text-muted">
                {t("Sin promesas de rentabilidad. Sin ejecución real todavía. Solo definición, validación y medición.")}
              </p>
              <Link
                href="/lab"
                className="mt-6 inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.2em] text-accent transition hover:gap-3"
              >
                {t("probar ahora")} <span aria-hidden>→</span>
              </Link>
            </div>

            <ul className="grid gap-px overflow-hidden rounded-xl border border-line bg-line/70 sm:grid-cols-2">
              {capabilities.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-3 bg-surface px-5 py-4 text-[13.5px] leading-relaxed text-ink/80"
                >
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent-2/70" />
                  {t(item)}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="border-t border-line/70">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-6 py-10 text-[11px] text-muted sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-mono uppercase tracking-[0.14em]">
            <span>Oryon · v0.1.14</span>
            {[
              { href: "/aprender", label: "Aprender" },
              { href: "/glosario", label: "Glosario" },
              { href: "/biblioteca", label: "Biblioteca" },
              { href: "/precios", label: "Precios" },
              { href: "/confianza", label: "Confianza" },
              { href: "/estado", label: "Estado" },
              { href: "/seguridad", label: "Seguridad" },
              { href: "/docs", label: "Docs" },
              { href: "/legal", label: "Legal" },
            ].map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="transition hover:text-accent"
              >
                {t(link.label)}
              </Link>
            ))}
          </div>
          <span className="max-w-md leading-relaxed sm:text-right">
            {t("El rendimiento pasado no garantiza resultados futuros. Herramienta de análisis, no asesoramiento financiero.")}
          </span>
        </div>
      </footer>
    </>
  );
}

function HomeSkeleton() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-paper">
      <span className="font-mono text-[10px] uppercase tracking-[0.28em] text-muted">
        Oryon
      </span>
    </div>
  );
}
