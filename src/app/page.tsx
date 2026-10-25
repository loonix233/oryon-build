import Link from "next/link";
import { Nav } from "@/components/Nav";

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
  "Sin ejecución real ni credenciales de broker",
];

export default function Home() {
  return (
    <>
      <Nav />

      <main className="flex-1">
        {/* Hero */}
        <section className="hero-glow relative border-b border-line/60">
          <div className="mx-auto w-full max-w-6xl px-6 pb-24 pt-28 sm:pt-36">
            <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.32em] text-accent/70">
              <span className="h-px w-8 bg-accent/40" />
              MVP · forex y cripto
            </p>

            <h1 className="mt-8 max-w-4xl text-balance font-display text-[52px] leading-[0.98] tracking-[-0.02em] text-white sm:text-[76px]">
              Forja estrategias.
              <br />
              <span className="italic text-white/90">Mídelas</span> antes de
              creértelas.
            </h1>

            <p className="mt-8 max-w-lg text-pretty text-[15px] leading-[1.75] text-muted">
              Oryon reúne en un solo lugar el constructor de estrategias y el
              laboratorio de backtesting. La IA propone, el editor visual ajusta
              y el motor comprueba. Nada se valida por lo que diga un modelo.
            </p>

            <div className="mt-10 flex flex-wrap items-center gap-3">
              <Link
                href="/lab"
                className="rounded-full bg-[#e8e6e1] px-6 py-2.5 text-[13px] font-medium text-ink transition hover:bg-white"
              >
                Abrir el laboratorio
              </Link>
              <Link
                href="/strategies"
                className="rounded-full border border-line px-6 py-2.5 text-[13px] text-white/85 transition hover:border-white/25 hover:text-white"
              >
                Ver estrategias
              </Link>
            </div>
          </div>
        </section>

        {/* Pilares */}
        <section className="border-b border-line/60">
          <div className="mx-auto grid w-full max-w-6xl grid-cols-1 divide-y divide-line/60 px-6 md:grid-cols-3 md:divide-x md:divide-y-0">
            {pillars.map((pillar) => (
              <article
                key={pillar.number}
                className="py-10 md:px-8 md:py-14 md:first:pl-0 md:last:pr-0"
              >
                <p className="font-mono text-[10px] tracking-[0.3em] text-muted/70">
                  {pillar.number}
                </p>
                <h2 className="mt-5 font-display text-[26px] leading-none text-white">
                  {pillar.title}
                </h2>
                <p className="mt-3 max-w-xs text-[13.5px] leading-[1.75] text-muted">
                  {pillar.body}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Capacidades */}
        <section className="mx-auto w-full max-w-6xl px-6 py-20">
          <div className="grid gap-12 md:grid-cols-[280px_minmax(0,1fr)]">
            <div>
              <h2 className="font-display text-[34px] leading-[1.05] text-white">
                Lo que el MVP
                <br />
                <span className="italic text-white/85">sí</span> hace
              </h2>
              <p className="mt-4 max-w-[240px] text-[13px] leading-[1.75] text-muted">
                Sin promesas de rentabilidad. Sin ejecución real todavía. Solo
                definición, validación y medición.
              </p>
              <Link
                href="/lab"
                className="mt-6 inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.22em] text-accent transition hover:gap-3"
              >
                probar ahora <span aria-hidden>→</span>
              </Link>
            </div>

            <ul className="divide-y divide-line/60 border-y border-line/60">
              {capabilities.map((item) => (
                <li
                  key={item}
                  className="flex items-baseline gap-4 py-4 text-[14px] text-white/80"
                >
                  <span className="font-mono text-[10px] text-accent/50">
                    ·
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="border-t border-line/60">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-6 py-10 text-[11px] text-muted sm:flex-row sm:items-center sm:justify-between">
          <span className="font-mono tracking-[0.18em]">ORYON BUILD · v0.1.0</span>
          <span className="max-w-md leading-relaxed sm:text-right">
            El rendimiento pasado no garantiza resultados futuros. Herramienta de
            análisis, no asesoramiento financiero.
          </span>
        </div>
      </footer>
    </>
  );
}
