import { Nav } from "@/components/Nav";
import { StrategyLab } from "@/components/StrategyLab";

export const metadata = {
  title: "Laboratorio — Oryon",
};

export default function LabPage() {
  return (
    <>
      <Nav />

      <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-8">
        <header className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-widest text-accent/80">
              laboratorio
            </p>
            <h1 className="mt-1 text-2xl font-medium tracking-tight text-white">
              Constructor y backtest
            </h1>
          </div>
          <p className="max-w-md text-xs leading-relaxed text-muted">
            Editar aquí no sobrescribe nada: en la versión persistida, cada
            cambio genera una versión nueva de la estrategia.
          </p>
        </header>

        <StrategyLab />
      </main>
    </>
  );
}
