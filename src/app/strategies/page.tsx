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

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-12">
        <header className="mb-10 flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
              <span className="h-px w-6 bg-accent/40" />
              estrategias
            </p>
            <h1 className="mt-3 font-display text-[38px] leading-none tracking-tight text-ink">
              Biblioteca
            </h1>
          </div>
          <Link
            href="/lab"
            className="self-start rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90 sm:self-auto"
          >
            Crear en el laboratorio
          </Link>
        </header>

        <div className="grid gap-5 md:grid-cols-2">
          {strategyPresets.map((strategy) => (
            <article
              key={strategy.name}
              className="card-shadow-sm group flex flex-col overflow-hidden rounded-xl border border-line bg-surface transition duration-200 hover:-translate-y-0.5 hover:border-accent/30"
            >
              <div className="flex items-start justify-between gap-4 p-6">
                <div>
                  <p className="font-mono text-[9px] uppercase tracking-[0.26em] text-muted">
                    {strategy.market} · {strategy.timeframe}
                  </p>
                  <h2 className="mt-2 font-display text-[25px] leading-tight text-ink">
                    {strategy.name}
                  </h2>
                </div>
                <span className="mt-1 shrink-0 rounded-full border border-line bg-surface-2 px-2.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
                  {strategy.symbol}
                </span>
              </div>

              <p className="px-6 pb-6 text-[13px] leading-[1.75] text-muted">
                {strategy.description}
              </p>

              <dl className="mt-auto grid grid-cols-3 gap-px border-t border-line/70 bg-line/70">
                <div className="bg-surface px-6 py-3">
                  <dt className="text-[9px] uppercase tracking-[0.18em] text-muted">
                    símbolo
                  </dt>
                  <dd className="mt-1 font-mono text-[12px] text-ink/85">
                    {strategy.symbol}
                  </dd>
                </div>
                <div className="bg-surface px-6 py-3">
                  <dt className="text-[9px] uppercase tracking-[0.18em] text-muted">
                    temporalidad
                  </dt>
                  <dd className="mt-1 font-mono text-[12px] text-ink/85">
                    {strategy.timeframe}
                  </dd>
                </div>
                <div className="bg-surface px-6 py-3">
                  <dt className="text-[9px] uppercase tracking-[0.18em] text-muted">
                    dirección
                  </dt>
                  <dd className="mt-1 font-mono text-[12px] text-ink/85">
                    {strategy.direction}
                  </dd>
                </div>
              </dl>

              <div className="flex items-center justify-between border-t border-line/70 px-6 py-3.5">
                <span className="font-mono text-[10px] tracking-wide text-muted">
                  v1 · borrador local
                </span>
                <Link
                  href="/lab"
                  className="text-[12px] text-accent transition group-hover:underline"
                >
                  abrir en el laboratorio →
                </Link>
              </div>
            </article>
          ))}
        </div>

        <p className="mt-10 border-l-2 border-line pl-4 text-[12px] leading-[1.75] text-muted">
          Las estrategias se guardan en base de datos cuando conectes Postgres (
          <code className="font-mono text-ink/70">DATABASE_URL</code>) y ejecutes
          las migraciones de Prisma. Mientras tanto, esta biblioteca muestra los
          presets incluidos en el código.
        </p>
      </main>
    </>
  );
}
