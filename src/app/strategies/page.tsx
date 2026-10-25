import Link from "next/link";
import { Nav } from "@/components/Nav";
import { strategyPresets } from "@/lib/strategy/presets";

export const metadata = {
  title: "Estrategias — Oryon",
};

export default function StrategiesPage() {
  return (
    <>
      <Nav />

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">
        <header className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-widest text-accent/80">
              estrategias
            </p>
            <h1 className="mt-1 text-2xl font-medium tracking-tight text-white">
              Biblioteca
            </h1>
          </div>
          <Link
            href="/lab"
            className="rounded-md border border-line px-4 py-2 text-sm text-white/90 transition hover:border-white/30"
          >
            Crear en el laboratorio
          </Link>
        </header>

        <div className="grid gap-4 md:grid-cols-2">
          {strategyPresets.map((strategy) => (
            <article
              key={strategy.name}
              className="flex flex-col rounded-xl border border-line bg-panel p-5"
            >
              <div className="flex items-start justify-between gap-4">
                <h2 className="text-base font-medium text-white">
                  {strategy.name}
                </h2>
                <span className="shrink-0 rounded border border-line px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-muted">
                  {strategy.market}
                </span>
              </div>

              <p className="mt-2 text-sm leading-relaxed text-muted">
                {strategy.description}
              </p>

              <dl className="mt-4 grid grid-cols-3 gap-2 font-mono text-[11px] text-muted">
                <div>
                  <dt className="text-muted/70">símbolo</dt>
                  <dd className="text-white/85">{strategy.symbol}</dd>
                </div>
                <div>
                  <dt className="text-muted/70">temporalidad</dt>
                  <dd className="text-white/85">{strategy.timeframe}</dd>
                </div>
                <div>
                  <dt className="text-muted/70">dirección</dt>
                  <dd className="text-white/85">{strategy.direction}</dd>
                </div>
              </dl>

              <div className="mt-5 flex items-center justify-between border-t border-line-soft pt-4">
                <span className="font-mono text-[11px] text-muted">
                  v1 · borrador local
                </span>
                <Link
                  href="/lab"
                  className="text-xs text-accent transition hover:underline"
                >
                  abrir en el laboratorio →
                </Link>
              </div>
            </article>
          ))}
        </div>

        <p className="mt-8 rounded-lg border border-line bg-panel/50 px-4 py-3 text-xs leading-relaxed text-muted">
          Las estrategias se guardan en base de datos cuando conectes Postgres
          (<code className="font-mono text-white/80">DATABASE_URL</code>) y
          ejecutes las migraciones de Prisma. Mientras tanto, esta biblioteca
          muestra los presets incluidos en el código.
        </p>
      </main>
    </>
  );
}
