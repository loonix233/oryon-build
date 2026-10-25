import { Nav } from "@/components/Nav";
import { StrategyLab } from "@/components/StrategyLab";

export const metadata = {
  title: "Laboratorio — Oryon",
};

export default function LabPage() {
  return (
    <>
      <Nav />

      <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-10">
        <header className="mb-8 flex flex-col gap-4 border-b border-line/60 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-accent/60">
              <span className="h-px w-6 bg-accent/30" />
              laboratorio
            </p>
            <h1 className="mt-3 font-display text-[36px] leading-none tracking-tight text-white">
              Constructor y backtest
            </h1>
          </div>
          <p className="max-w-sm text-[12px] leading-[1.75] text-muted">
            Editar aquí no sobrescribe nada: en la versión persistida, cada
            cambio genera una versión nueva de la estrategia.
          </p>
        </header>

        <StrategyLab />
      </main>
    </>
  );
}
