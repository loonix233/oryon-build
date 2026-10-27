import { Suspense } from "react";
import { Nav } from "@/components/Nav";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { AccountPanel } from "@/components/AccountPanel";

export const metadata = {
  title: "Cuenta",
};

type CuentaSearchParams = Promise<{ verificar?: string | string[] }>;

export default function CuentaPage({
  searchParams,
}: {
  searchParams: CuentaSearchParams;
}) {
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

        <Suspense fallback={<Banner />}>
          <VerificationNotice searchParams={searchParams} />
        </Suspense>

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

function Banner() {
  return <div className="mb-6 h-0" />;
}

async function VerificationNotice({
  searchParams,
}: {
  searchParams: CuentaSearchParams;
}) {
  const { verificar } = await searchParams;
  if (!verificar) return null;

  return (
    <div className="mb-6 rounded-xl border border-accent/30 bg-accent/5 px-5 py-4 text-[12.5px] leading-relaxed text-ink">
      Te hemos enviado un correo para verificar la cuenta. Abre el enlace y
      quedará confirmada; si no llega, puedes reenviarlo aquí abajo.
    </div>
  );
}

async function Account() {
  const user = await requireUser();

  const counts = await prisma.user.findUnique({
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
  });

  const stats = counts?._count ?? {
    strategies: 0,
    deployments: 0,
    aiProposals: 0,
  };

  return (
    <AccountPanel
      user={{
        id: user.id,
        email: user.email,
        name: user.name,
        emailVerifiedAt: user.emailVerifiedAt,
      }}
      stats={stats}
    />
  );
}
