import { Suspense } from "react";
import { Nav } from "@/components/Nav";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { AccountPanel } from "@/components/AccountPanel";

export const metadata = {
  title: "Cuenta",
};

export default function CuentaPage() {
  return (
    <>
      <Nav />

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-12">
        <header className="mb-10 flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
              <span className="h-px w-6 bg-accent/40" />
              cuenta
            </p>
            <h1 className="mt-3 font-display text-[clamp(40px,7vw,72px)] leading-[0.95] tracking-tight text-ink">
              Mi cuenta
            </h1>
            <p className="mt-4 max-w-2xl text-[14px] leading-[1.9] text-muted">
              Gestiona la contraseña, exporta tus datos o borra la cuenta en
              local.
            </p>
          </div>
        </header>

        <Suspense
          fallback={
            <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
              <div className="card-shadow rounded-xl border border-line bg-surface" />
              <div className="flex flex-col gap-6">
                <div className="card-shadow rounded-xl border border-line bg-surface" />
                <div className="card-shadow rounded-xl border border-line bg-surface" />
              </div>
            </div>
          }
        >
          <Account />
        </Suspense>
      </main>
    </>
  );
}

async function Account() {
  const user = await requireUser();

  const [counts] = await Promise.all([
    prisma.user.findUnique({
      where: { id: user.id },
      select: {
        _count: {
          select: {
            strategies: true,
            deployments: true,
            aiProposals: true,
          },
        },
      },
    }),
  ]);

  const stats = counts?._count ?? {
    strategies: 0,
    deployments: 0,
    aiProposals: 0,
  };

  return (
    <AccountPanel
      user={{ id: user.id, email: user.email, name: user.name }}
      stats={stats}
    />
  );
}
