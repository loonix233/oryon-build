import Link from "next/link";
import type { Metadata } from "next";
import { BillingPortalButton } from "@/components/BillingPortalButton";
import { CheckoutButton } from "@/components/CheckoutButton";
import { Nav } from "@/components/Nav";
import { SiteFooter } from "@/components/SiteFooter";
import { WaitlistForm } from "@/components/WaitlistForm";
import { getSessionUser } from "@/lib/auth/session";
import { getUsageSummary } from "@/lib/billing/quota";
import {
  betaMode,
  billingConfigured,
  PLANS,
  stripePriceId,
  type Plan,
} from "@/lib/billing/plans";
import { getEffectivePlan } from "@/lib/billing/subscription";
import { formatDate, formatNumber } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { seoMetadata } from "@/lib/seo/metadata";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return seoMetadata({
    path: "/precios",
    title: t("Precios"),
    description: t(
      "Planes de Oryon: gratis para probar, Pro para operar y Equipo para mesas pequeñas. Precio fundador para las primeras 100 cuentas.",
    ),
    eyebrow: "precios",
  });
}

function UsageBar({
  label,
  used,
  limit,
}: {
  label: string;
  used: number;
  limit: number;
}) {
  const pct = limit > 0 ? Math.min(100, (used / limit) * 100) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 font-mono text-[10px]">
        <span className="text-muted">{label}</span>
        <span className="text-ink/80">
          {used} / {limit}
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2">
        <div
          className={`h-full rounded-full ${
            pct >= 90 ? "bg-down" : pct >= 70 ? "bg-accent-2" : "bg-accent"
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function PlanCard({
  plan,
  t,
  loggedIn,
  configured,
  founderAvailable,
}: {
  plan: Plan;
  t: (key: string) => string;
  loggedIn: boolean;
  configured: boolean;
  founderAvailable: boolean;
}) {
  const paid = plan.id !== "free";
  const founderPrice = founderAvailable ? plan.founderPriceMonthly : null;

  return (
    <article
      className={`card-shadow-sm flex h-full flex-col rounded-2xl border bg-surface p-6 ${
        plan.highlighted
          ? "border-accent/50 ring-1 ring-accent/20"
          : "border-line"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-muted">
            {t(plan.name)}
          </p>
          <p className="mt-2 font-display text-[38px] leading-none text-ink">
            {plan.priceMonthly === 0
              ? "0 €"
              : `${formatNumber(plan.priceMonthly, 0)} €`}
            <span className="ml-1 font-sans text-[12px] text-muted">/mes</span>
          </p>
        </div>
        {plan.highlighted && (
          <span className="rounded-full bg-accent px-2.5 py-1 font-mono text-[8px] uppercase tracking-[0.14em] text-paper">
            {t("recomendado")}
          </span>
        )}
      </div>

      {founderPrice !== null && (
        <p className="mt-2 inline-flex w-fit rounded-full border border-accent-2/30 bg-accent-2/[0.06] px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.12em] text-accent-2">
          {t("fundador")} {formatNumber(founderPrice, 0)} €/mes
        </p>
      )}

      <p className="mt-3 text-[12px] leading-relaxed text-muted">
        {t(plan.tagline)}
      </p>

      <ul className="mt-4 flex-1 space-y-2 text-[11.5px] leading-relaxed text-ink/80">
        {plan.features.map((feature) => (
          <li key={feature} className="flex items-start gap-2">
            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent-2" />
            {t(feature)}
          </li>
        ))}
      </ul>

      <div className="mt-5 border-t border-line/70 pt-4">
        {!paid ? (
          <Link
            href={loggedIn ? "/lab" : "/register"}
            className="inline-flex rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
          >
            {t("Empezar gratis")}
          </Link>
        ) : configured ? (
          loggedIn ? (
            <CheckoutButton
              plan={plan.id as "pro" | "team"}
              founder={Boolean(founderPrice)}
              label={
                founderPrice
                  ? `${t("Reservar fundador")} · ${formatNumber(founderPrice, 0)} €/mes`
                  : t("Pasar a este plan")
              }
            />
          ) : (
            <Link
              href="/register?next=/precios"
              className="inline-flex rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90"
            >
              {t("Crear cuenta para pagar")}
            </Link>
          )
        ) : (
          <a
            href="#waitlist"
            className="inline-flex rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90"
          >
            {t("Reservar precio fundador")}
          </a>
        )}
      </div>
    </article>
  );
}

export default async function PricingPage({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string | string[] }>;
}) {
  const t = await getT();
  const params = await searchParams;
  const checkout = typeof params.checkout === "string" ? params.checkout : "";
  const user = await getSessionUser();
  const usage = user ? await getUsageSummary(user.id) : null;
  const effective = user ? await getEffectivePlan(user.id) : null;
  const beta = betaMode();
  const configured = billingConfigured();

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-12">
        <header className="text-center">
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
            {t("precios")}
          </p>
          <h1 className="mx-auto mt-3 max-w-3xl font-display text-[42px] leading-[1.02] tracking-tight text-ink sm:text-[52px]">
            {t("Paga por el motor, no por humo.")}
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-[13.5px] leading-[1.8] text-muted">
            {t(
              "Empieza gratis. Cuando el laboratorio y la ejecución formen parte de tu rutina, pasa a Pro o Equipo. Las cuotas son claras y no hay permanencia.",
            )}
          </p>
          <div className="mt-5 inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-accent-2/30 bg-accent-2/[0.06] px-4 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-accent-2">
            <span>{t("precio fundador")}</span>
            <span className="text-muted/50">·</span>
            <span>{t("primeras 100 cuentas")}</span>
            <span className="text-muted/50">·</span>
            <span>{t("se mantiene mientras sigas suscrito")}</span>
          </div>
        </header>

        {beta && (
          <div className="mx-auto mt-5 max-w-3xl rounded-xl border border-accent-2/30 bg-accent-2/[0.06] px-4 py-3 text-center text-[12px] leading-relaxed text-accent-2">
            {t(
              "Beta gratuita: ahora mismo no se cobra nada. Los planes son orientativos y la lista de espera solo sirve para avisarte cuando abramos plazas.",
            )}
          </div>
        )}

        {checkout === "success" && (
          <p className="mx-auto mt-5 max-w-2xl rounded-xl border border-up/30 bg-up/[0.05] px-4 py-3 text-center text-[12px] text-up">
            {t(
              "Pago completado. Stripe puede tardar unos segundos en confirmar la suscripción; si no ves el plan, recarga esta página.",
            )}
          </p>
        )}
        {checkout === "cancel" && (
          <p className="mx-auto mt-5 max-w-2xl rounded-xl border border-line bg-surface px-4 py-3 text-center text-[12px] text-muted">
            {t("Pago cancelado. No se ha cobrado nada.")}
          </p>
        )}

        <section className="mt-8 grid gap-4 lg:grid-cols-3">
          {PLANS.map((plan) => {
            const founderAvailable =
              plan.id !== "free" && Boolean(stripePriceId(plan.id, true));
            const canCheckout =
              plan.id !== "free" &&
              configured &&
              Boolean(stripePriceId(plan.id, founderAvailable));
            return (
              <PlanCard
                key={plan.id}
                plan={plan}
                t={t}
                loggedIn={Boolean(user)}
                configured={canCheckout}
                founderAvailable={founderAvailable}
              />
            );
          })}
        </section>

        <p className="mx-auto mt-4 max-w-3xl text-center text-[10.5px] leading-relaxed text-muted/70">
          {t(
            "Precios en euros. Stripe calcula impuestos y muestra el importe final antes de pagar. La suscripción se renueva cada mes y puedes cancelarla cuando quieras desde el portal.",
          )}{" "}
          <Link href="/legal/terminos" className="text-accent hover:underline">
            {t("Términos")}
          </Link>
          {" · "}
          <Link href="/legal/privacidad" className="text-accent hover:underline">
            {t("Privacidad")}
          </Link>
          {" · "}
          <Link href="/legal/reembolsos" className="text-accent hover:underline">
            {t("Reembolsos")}
          </Link>
        </p>

        {effective &&
          (effective.planId !== "free" || effective.stripeCustomerId) && (
            <section className="card-shadow-sm mt-6 rounded-2xl border border-line bg-surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
                    {t("Tu suscripción")}
                  </h2>
                  <p className="mt-1 text-[13px] text-ink">
                    {t("Plan")} {t(effective.plan.name)} ·{" "}
                    <span className="text-muted">{t(effective.status)}</span>
                    {effective.currentPeriodEnd
                      ? ` · ${
                          effective.cancelAtPeriodEnd
                            ? t("acceso hasta")
                            : t("próxima renovación")
                        } ${formatDate(effective.currentPeriodEnd)}`
                      : ""}
                  </p>
                  {effective.cancelAtPeriodEnd && (
                    <p className="mt-1 text-[11px] text-accent-2">
                      {t(
                        "La suscripción no se renovará. Puedes reactivarla desde el portal antes de que termine el periodo.",
                      )}
                    </p>
                  )}
                  {effective.status === "past_due" && (
                    <p className="mt-1 text-[11px] text-down">
                      {t(
                        "El último pago falló. Actualiza el método de pago para no perder el acceso.",
                      )}
                    </p>
                  )}
                </div>
                <BillingPortalButton />
              </div>
            </section>
          )}

        {usage && (
          <section className="card-shadow-sm mt-6 rounded-2xl border border-line bg-surface p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
                  {t("tu plan y consumo")}
                </h2>
                <p className="mt-1 text-[12px] text-muted">
                  {t("Plan actual")}:{" "}
                  <span className="text-ink">{t(usage.plan.name)}</span> ·{" "}
                  {t("ventana de 30 días")}
                </p>
              </div>
              <Link
                href="/api/billing/usage"
                className="font-mono text-[9px] uppercase tracking-[0.12em] text-accent hover:underline"
              >
                {t("ver JSON")}
              </Link>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <UsageBar
                label={t("estrategias")}
                used={usage.usage.strategies}
                limit={usage.limits.strategies}
              />
              <UsageBar
                label={t("despliegues")}
                used={usage.usage.deployments}
                limit={usage.limits.deployments}
              />
              <UsageBar
                label={t("backtests")}
                used={usage.usage.backtests}
                limit={usage.limits.backtestsPerMonth}
              />
              <UsageBar
                label={t("carteras")}
                used={usage.usage.portfolio}
                limit={usage.limits.portfolioPerMonth}
              />
              <UsageBar
                label={t("IA")}
                used={usage.usage.aiCalls}
                limit={usage.limits.aiCallsPerMonth}
              />
            </div>
          </section>
        )}

        <section id="waitlist" className="mt-8 scroll-mt-24">
          <WaitlistForm
            defaultEmail={user?.email ?? ""}
            defaultPlan="pro"
            source="precios"
          />
        </section>

        <section className="mt-8 grid gap-3 md:grid-cols-2">
          {[
            {
              q: t("¿Puedo cancelar cuando quiera?"),
              a: t(
                "Sí. La suscripción se cancela desde el portal de Stripe y mantienes el acceso hasta el final del periodo pagado.",
              ),
            },
            {
              q: t("¿Qué pasa si supero una cuota?"),
              a: t(
                "La acción concreta se bloquea con un aviso y un enlace para mejorar el plan. Tus datos y estrategias no se borran.",
              ),
            },
            {
              q: t("¿El plan gratis caduca?"),
              a: t(
                "No. Puedes quedarte en Gratis indefinidamente con sus límites. El precio fundador solo aplica a las primeras 100 cuentas de pago.",
              ),
            },
            {
              q: t("¿Stripe ve mis estrategias?"),
              a: t(
                "No. Stripe solo gestiona el cobro. Las estrategias, claves de IA y credenciales de bróker viven en Oryon.",
              ),
            },
          ].map((item) => (
            <details
              key={item.q}
              className="rounded-xl border border-line bg-surface px-4 py-3"
            >
              <summary className="cursor-pointer text-[12.5px] font-medium text-ink marker:content-none">
                {item.q}
              </summary>
              <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
                {item.a}
              </p>
            </details>
          ))}
        </section>

        <p className="mt-8 text-center text-[11px] leading-relaxed text-muted/70">
          {t("¿Quieres entender antes cómo se calcula todo?")}{" "}
          <Link href="/confianza" className="text-accent hover:underline">
            {t("Metodología y límites")}
          </Link>{" "}
          ·{" "}
          <Link href="/estado" className="text-accent hover:underline">
            {t("Estado del servicio")}
          </Link>
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
