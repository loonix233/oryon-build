import Link from "next/link";
import type { Metadata } from "next";
import { BillingPortalButton } from "@/components/BillingPortalButton";
import { CheckoutButton } from "@/components/CheckoutButton";
import { Nav } from "@/components/Nav";
import {
  PricingConsentCheckbox,
  PricingConsentProvider,
} from "@/components/PricingConsent";
import { SiteFooter } from "@/components/SiteFooter";
import { UsageResetCountdown } from "@/components/UsageResetCountdown";
import { getSessionUser } from "@/lib/auth/session";
import { getUsageSummary } from "@/lib/billing/quota";
import {
  betaMode,
  billingConfigured,
  PLANS,
  priceAtCheckout,
  stripeMode,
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
      "Planes de Oryon: gratis para probar, Pro para operar y Team para mesas pequeñas.",
    ),
    eyebrow: "precios",
  });
}

function UsageBar({
  label,
  used,
  limit,
  unlimited = false,
}: {
  label: string;
  used: number;
  limit: number;
  unlimited?: boolean;
}) {
  const pct =
    !unlimited && limit > 0 ? Math.min(100, (used / limit) * 100) : 0;
  return (
    <div className="rounded-xl border border-line/70 bg-paper/50 p-3.5 transition hover:border-accent/30">
      <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
        {label}
      </p>
      <div className="mt-2 flex items-baseline justify-between gap-2">
        <span className="font-display text-[26px] leading-none text-ink">
          {used}
        </span>
        <span className="font-mono text-[9.5px] text-muted/60">
          {unlimited ? "∞" : `/ ${limit}`}
        </span>
      </div>
      <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-surface-2">
        <div
          className={`h-full rounded-full ${
            unlimited
              ? "bg-accent/30"
              : pct >= 90
                ? "bg-down"
                : pct >= 70
                  ? "bg-accent-2"
                  : "bg-accent"
          }`}
          style={{ width: unlimited ? "100%" : `${pct}%` }}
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
  desktop,
  state,
}: {
  plan: Plan;
  t: (key: string) => string;
  loggedIn: boolean;
  configured: boolean;
  desktop: boolean;
  state: "available" | "current" | "included";
}) {
  const paid = plan.id !== "free";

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
            {plan.name}
          </p>
          <p className="mt-2 font-display text-[38px] leading-none text-ink">
            {plan.priceMonthly === 0
              ? `0 ${plan.currency === "USD" ? "$" : "€"}`
              : `${formatNumber(plan.priceMonthly, 0)} ${plan.currency === "USD" ? "$" : "€"}`}
            <span className="ml-1 font-sans text-[12px] text-muted">
              {t("/mes")}
            </span>
          </p>
        </div>
        {plan.highlighted && (
          <span className="rounded-full bg-accent px-2.5 py-1 font-mono text-[8px] uppercase tracking-[0.14em] text-paper">
            {t("recomendado")}
          </span>
        )}
      </div>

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
        {state === "current" ? (
          <span className="inline-flex rounded-full border border-accent/40 bg-accent/[0.06] px-5 py-2 text-[12px] font-medium text-accent">
            {t("Tu plan actual")}
          </span>
        ) : state === "included" ? (
          <span className="inline-flex rounded-full border border-line bg-surface-2/50 px-5 py-2 text-[12px] text-muted">
            {t("Incluido en tu plan")}
          </span>
        ) : !paid ? (
          <Link
            href={loggedIn ? "/lab" : "/register"}
            className="inline-flex rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
          >
            {t("Empezar gratis")}
          </Link>
        ) : desktop ? (
          <Link
            href="https://oryonai.es/precios"
            className="inline-flex rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90"
          >
            {t("Pagar en la web")}
          </Link>
        ) : configured ? (
          loggedIn ? (
            <CheckoutButton
              plan={plan.id as "pro" | "team" | "ultimate"}
              label={t("Pasar a este plan")}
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
          <span className="inline-flex rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-muted">
            {t("Pago no disponible")}
          </span>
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
  const testPayments = configured && stripeMode() === "test";
  const desktop = process.env.ORYON_DESKTOP_AUTOLOGIN === "true";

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
              "Empieza gratis. Cuando el laboratorio y la ejecución formen parte de tu rutina, pasa a Pro, Team o Ultimate. Las cuotas son claras y no hay permanencia.",
            )}
          </p>
        </header>

        {beta && !desktop && !testPayments && (
          <div className="mx-auto mt-5 max-w-3xl rounded-xl border border-accent-2/30 bg-accent-2/[0.06] px-4 py-3 text-center text-[12px] leading-relaxed text-accent-2">
            {t(
              "Beta gratuita: ahora mismo no se cobra nada. Los planes son orientativos.",
            )}
          </div>
        )}

        {testPayments && (
          <div className="mx-auto mt-5 max-w-3xl rounded-xl border border-line bg-surface-2/40 px-4 py-3 text-center text-[12px] leading-relaxed text-muted">
            {t(
              "Pagos en modo de prueba: no se realizará ningún cargo real.",
            )}
          </div>
        )}

        {checkout === "upgraded" && (
          <div className="mx-auto mt-5 max-w-2xl rounded-xl border border-up/30 bg-up/[0.05] px-4 py-3 text-center text-[12px] text-up">
            <p>
              {t(
                "Plan actualizado. Stripe cobrará la diferencia prorrateada en la próxima factura.",
              )}
            </p>
            <Link
              href="/equipo"
              className="mt-2 inline-block font-medium text-accent hover:underline"
            >
              {t("Invita a tu equipo")} →
            </Link>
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

        <PricingConsentProvider>
          <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {PLANS.map((plan) => {
              const canCheckout =
                plan.id !== "free" &&
                configured &&
                priceAtCheckout(plan.id);
              const order = { free: 0, pro: 1, team: 2, ultimate: 3 } as const;
              const state =
                effective?.planId === plan.id
                  ? "current"
                  : effective &&
                      plan.id !== "free" &&
                      order[effective.planId] > order[plan.id]
                    ? "included"
                    : "available";
              return (
                <PlanCard
                  key={plan.id}
                  plan={plan}
                  t={t}
                  loggedIn={Boolean(user)}
                  configured={canCheckout}
                  desktop={desktop}
                  state={state}
                />
              );
            })}
          </section>

          {user && !desktop && configured && <PricingConsentCheckbox />}
        </PricingConsentProvider>

        <p className="mx-auto mt-4 max-w-3xl text-center text-[10.5px] leading-relaxed text-muted/70">
          {t(
            "Los precios se muestran en euros o dólares según el plan. Stripe calcula impuestos y muestra el importe final antes de pagar. La suscripción se renueva cada mes y puedes cancelarla cuando quieras desde el portal.",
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
          !effective.managedByTeam &&
          (effective.planId !== "free" || effective.stripeCustomerId) && (
            <section className="card-shadow-sm mt-6 rounded-2xl border border-line bg-surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
                    {t("Tu suscripción")}
                  </h2>
                  <p className="mt-1 text-[13px] text-ink">
                    {t("Plan")} {effective.plan.name} ·{" "}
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
          <section className="card-shadow-sm mt-6 overflow-hidden rounded-2xl border border-line bg-surface">
            <div className="hero-glow border-b border-line/70 px-6 py-5">
              <p className="flex items-center gap-2.5 font-mono text-[9.5px] uppercase tracking-[0.24em] text-accent">
                <span className="h-px w-5 bg-accent/40" />
                {t("tu plan y consumo")}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <h2 className="font-display text-[28px] leading-none tracking-tight text-ink">
                  {usage.plan.name}
                </h2>
                <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-muted">
                  {usage.planId === "free"
                    ? t("reinicio diario a las 00:00 (hora peninsular)")
                    : t("reinicio mensual el día 1 (hora peninsular)")}
                </span>
                {usage.beta && (
                  <span className="rounded-full border border-accent-2/30 bg-accent-2/[0.07] px-2.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-accent-2">
                    Beta
                  </span>
                )}
              </div>
              {!usage.unlimited && (
                <UsageResetCountdown
                  resetAt={usage.resets.backtests}
                  serverNow={usage.now}
                  daily={usage.planId === "free"}
                />
              )}
            </div>

            <div className="grid gap-3 px-6 py-5 sm:grid-cols-2 lg:grid-cols-5">
              <UsageBar
                label={t("estrategias")}
                used={usage.usage.strategies}
                limit={usage.limits.strategies}
                unlimited={usage.beta || usage.unlimited}
              />
              <UsageBar
                label={t("despliegues")}
                used={usage.usage.deployments}
                limit={usage.limits.deployments}
                unlimited={usage.beta || usage.unlimited}
              />
              <UsageBar
                label={t("backtests")}
                used={usage.usage.backtests}
                limit={usage.limits.backtestsPerMonth}
                unlimited={usage.beta || usage.unlimited}
              />
              <UsageBar
                label={t("carteras")}
                used={usage.usage.portfolio}
                limit={usage.limits.portfolioPerMonth}
                unlimited={usage.beta || usage.unlimited}
              />
              <UsageBar
                label={t("IA")}
                used={usage.usage.aiCalls}
                limit={usage.limits.aiCallsPerMonth}
                unlimited={usage.beta || usage.unlimited}
              />
            </div>
            <p className="px-6 pb-1 text-[10px] leading-relaxed text-muted/80">
              {t("Los despliegues solo cuentan cuando se han iniciado.")}
            </p>

            {usage.beta ? (
              <div className="px-6 pb-5">
                <p className="flex gap-2.5 rounded-xl border border-accent-2/25 bg-accent-2/[0.05] px-3.5 py-2.5 text-[11px] leading-relaxed text-accent-2">
                  <span aria-hidden="true" className="font-mono">
                    ⓘ
                  </span>
                  {t(
                    "Beta gratuita: durante esta fase no se aplican los límites del plan. Se activarán cuando abra el cobro.",
                  )}
                </p>
              </div>
            ) : null}
          </section>
        )}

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
                "No. Puedes quedarte en Gratis indefinidamente con sus límites.",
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
