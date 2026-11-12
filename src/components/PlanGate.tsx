import Link from "next/link";
import type { ReactNode } from "react";
import { Nav } from "@/components/Nav";
import { SiteFooter } from "@/components/SiteFooter";
import { getPlanAccess } from "@/lib/billing/access";
import type { PlanFeature } from "@/lib/billing/plans";
import { getT } from "@/lib/i18n/server";

/**
 * Devuelve `null` si el plan incluye la función y, si no, la pantalla de
 * mejora de plan. Se usa al principio de las páginas de pago.
 */
export async function planGate(
  userId: string | null | undefined,
  feature: PlanFeature,
): Promise<ReactNode | null> {
  const access = userId ? await getPlanAccess(userId) : null;
  if (access?.has(feature)) return null;

  const t = await getT();

  return (
    <>
      <Nav />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-6 py-16">
        <div className="card-shadow rounded-2xl border border-line bg-surface p-8 text-center sm:p-12">
          <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-accent">
            {t("Función de Pro")}
          </p>
          <h1 className="mt-4 font-display text-[clamp(30px,5vw,44px)] leading-tight tracking-tight text-ink">
            {t("Esta sección forma parte del plan Pro")}
          </h1>
          <p className="mx-auto mt-4 max-w-md text-[13px] leading-[1.8] text-muted">
            {t(
              "Incluye la app de escritorio, ejecución en cuenta real, copy trading, Telegram con ejecución automática, monitor de estrategias y límites mucho más altos.",
            )}
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/precios"
              className="rounded-full bg-accent px-6 py-2.5 text-[13px] font-medium text-paper transition hover:bg-accent/90"
            >
              {t("Ver planes y precios")}
            </Link>
            <Link
              href="/dashboard"
              className="rounded-full border border-line bg-surface px-6 py-2.5 text-[13px] text-ink transition hover:border-accent/40 hover:text-accent"
            >
              {t("Volver al dashboard")}
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
