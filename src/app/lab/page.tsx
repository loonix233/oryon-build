import { Suspense } from "react";
import { Nav } from "@/components/Nav";
import { StrategyLab } from "@/components/StrategyLab";
import { getSessionUser } from "@/lib/auth/session";
import { loadStrategyForLab } from "@/lib/persistence/queries";

export const metadata = {
  title: "Laboratorio",
};

type LabSearchParams = Promise<{
  s?: string | string[];
  v?: string | string[];
}>;

export default function LabPage({
  searchParams,
}: {
  searchParams: LabSearchParams;
}) {
  return (
    <>
      <Nav />

      <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-10">
        <header className="mb-8 flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
              <span className="h-px w-6 bg-accent/40" />
              laboratorio
            </p>
            <h1 className="mt-3 font-display text-[38px] leading-none tracking-tight text-ink">
              Constructor y backtest
            </h1>
          </div>
          <p className="max-w-sm text-[12px] leading-[1.75] text-muted">
            Editar aquí no sobrescribe nada: cada vez que guardas se crea una
            versión nueva, y cada backtest queda registrado en esa versión.
          </p>
        </header>

        <Suspense fallback={<LabSkeleton />}>
          <LabLoader searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}

async function LabLoader({ searchParams }: { searchParams: LabSearchParams }) {
  const user = await getSessionUser();
  const params = await searchParams;
  const first = (value?: string | string[]) =>
    Array.isArray(value) ? value[0] : value;

  const versionId = first(params.v);
  const strategyId = first(params.s);

  const loaded =
    user && (versionId || strategyId)
      ? await loadStrategyForLab(user.id, { versionId, strategyId })
      : null;

  return (
    <StrategyLab
      key={loaded ? loaded.saved.versionId : "draft"}
      initialStrategy={loaded?.strategy}
      initialSaved={loaded?.saved ?? null}
      authenticated={Boolean(user)}
    />
  );
}

function LabSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
      <div className="h-[560px] animate-pulse rounded-xl border border-line bg-surface-2/60" />
      <div className="flex flex-col gap-4">
        <div className="h-24 animate-pulse rounded-xl border border-line bg-surface-2/60" />
        <div className="h-64 animate-pulse rounded-xl border border-line bg-surface-2/60" />
      </div>
    </div>
  );
}
