import Link from "next/link";
import { Nav } from "@/components/Nav";

const pillars = [
  {
    label: "01 · Constructor",
    title: "Bloques, no código",
    body: "Cada estrategia es una definición estructurada: indicadores, condiciones y riesgo. Editable, versionable y comparable.",
  },
  {
    label: "02 · IA",
    title: "Describe, no programes",
    body: "La IA propone la definición. Tú la revisas en el editor visual y el motor la valida de forma determinista.",
  },
  {
    label: "03 · Laboratorio",
    title: "Medir antes de creer",
    body: "Backtesting con costes, curva de equity, drawdown y métricas separadas. Sin puntuaciones mágicas.",
  },
];

export default function Home() {
  return (
    <>
      <Nav />

      <main className="flex-1">
        <section className="grid-bg border-b border-line/60">
          <div className="mx-auto w-full max-w-6xl px-6 py-24">
            <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-line bg-panel px-3 py-1 font-mono text-[11px] uppercase tracking-widest text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              MVP · forex y cripto
            </p>

            <h1 className="max-w-3xl text-balance text-5xl font-semibold leading-[1.05] tracking-tight text-white sm:text-6xl">
              Forja estrategias.
              <br />
              Mídelas antes de creértelas.
            </h1>

            <p className="mt-6 max-w-xl text-pretty text-base leading-relaxed text-muted">
              Oryon es un constructor de estrategias con IA y un laboratorio de
              backtesting en el mismo sitio. La IA propone, el editor visual
              ajusta y el motor comprueba. Nada se valida por lo que diga un
              modelo.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link
                href="/lab"
                className="rounded-md bg-accent px-5 py-2.5 text-sm font-medium text-ink transition hover:brightness-110"
              >
                Abrir el laboratorio
              </Link>
              <Link
                href="/strategies"
                className="rounded-md border border-line px-5 py-2.5 text-sm text-white/90 transition hover:border-white/30"
              >
                Ver estrategias
              </Link>
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-6 py-20">
          <div className="grid gap-4 md:grid-cols-3">
            {pillars.map((pillar) => (
              <article
                key={pillar.label}
                className="rounded-xl border border-line bg-panel p-6 transition hover:border-line/0 hover:ring-1 hover:ring-accent/30"
              >
                <p className="font-mono text-[11px] uppercase tracking-widest text-accent/80">
                  {pillar.label}
                </p>
                <h2 className="mt-4 text-lg font-medium text-white">
                  {pillar.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {pillar.body}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section className="border-t border-line/60 bg-panel/40">
          <div className="mx-auto w-full max-w-6xl px-6 py-16">
            <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
              <div>
                <h2 className="text-2xl font-medium text-white">
                  Lo que el MVP sí hace
                </h2>
                <p className="mt-2 max-w-lg text-sm text-muted">
                  Sin promesas de rentabilidad. Sin ejecución real todavía.
                  Solo definición, validación y medición.
                </p>
              </div>
              <Link
                href="/lab"
                className="font-mono text-sm text-accent transition hover:underline"
              >
                probar ahora →
              </Link>
            </div>

            <ul className="mt-10 grid gap-px overflow-hidden rounded-xl border border-line bg-line md:grid-cols-2">
              {[
                "Formato de estrategia único y validado con esquema",
                "Motor de backtest determinista con costes reales",
                "Versiones inmutables: editar nunca sobrescribe",
                "Métricas separadas: drawdown, Sharpe, profit factor",
                "Forex y cripto desde el primer día",
                "Sin ejecución real ni gestión de credenciales de broker",
              ].map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-3 bg-panel px-5 py-4 text-sm text-white/85"
                >
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-accent/70" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="border-t border-line/60">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-6 py-8 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <span className="font-mono">oryon build · v0.1.0</span>
          <span>
            El rendimiento pasado no garantiza resultados futuros. Herramienta de
            análisis, no asesoramiento financiero.
          </span>
        </div>
      </footer>
    </>
  );
}
