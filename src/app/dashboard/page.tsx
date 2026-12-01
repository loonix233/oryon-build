import { Suspense } from "react";
import { Nav } from "@/components/Nav";
import { AppOnlySection } from "@/components/AppOnlySection";
import { Mt5Notice } from "@/components/Mt5Notice";
import { DashboardClient } from "@/components/dashboard/DashboardClient";
import { getSessionUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Dashboard de Trading") };
}

async function getDashboardData() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login?next=/dashboard");
  }
  return { user };
}

export default async function DashboardPage() {
  const t = await getT();
  if (process.env.ORYON_DESKTOP_AUTOLOGIN !== "true") {
    return <AppOnlySection title={t("Dashboard de Trading")} path="/dashboard" />;
  }
  return (
    <>
      <Nav />
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-6 py-12">
        <Mt5Notice />
        <header className="mb-10 flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
              <span className="h-px w-6 bg-accent/40" />
              {t("dashboard")}
            </p>
            <h1 className="mt-3 font-display text-[38px] leading-none tracking-tight text-ink">
              {t("Dashboard de Trading")}
            </h1>
          </div>
          <p className="max-w-sm text-[12px] leading-[1.75] text-muted">
            {t("Monitor en tiempo real: posiciones, P&L, watchlist y alertas.")}
          </p>
        </header>

        <Suspense fallback={<DashboardSkeleton />}>
          <DashboardLoader />
        </Suspense>
      </main>
    </>
  );
}

async function DashboardLoader() {
  await getDashboardData(); // Validates session, redirects if needed

  return <DashboardClient />;
}

function DashboardSkeleton() {
  return (
    <div className="flex h-[calc(100vh-200px)] flex-col">
      {/* Market Ticker skeleton */}
      <div className="h-14 animate-pulse rounded-xl border border-line bg-surface-2/60" />

      <div className="flex-1 flex overflow-hidden">
        {/* Left sidebar */}
        <aside className="w-64 flex-shrink-0 border-r border-line/50 bg-surface/50 hidden lg:block">
          <div className="h-full p-4 space-y-4">
            <div className="h-96 animate-pulse rounded-xl border border-line bg-surface-2/60" />
          </div>
        </aside>

        {/* Main content */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <div className="h-10 animate-pulse rounded-lg bg-surface-2/60" />
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 space-y-4">
                <div className="h-80 animate-pulse rounded-xl border border-line bg-surface-2/60" />
                <div className="h-64 animate-pulse rounded-xl border border-line bg-surface-2/60" />
              </div>
              <div className="space-y-4">
                <div className="h-96 animate-pulse rounded-xl border border-line bg-surface-2/60" />
              </div>
            </div>
          </div>
        </div>

        {/* Right sidebar */}
        <aside className="w-56 flex-shrink-0 border-l border-line/50 bg-surface/50 hidden xl:block">
          <div className="h-full animate-pulse rounded-xl border border-line bg-surface-2/60" />
        </aside>
      </div>
    </div>
  );
}