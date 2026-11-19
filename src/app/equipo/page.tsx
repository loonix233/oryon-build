import type { Metadata } from "next";
import Link from "next/link";
import { LeaveTeamButton } from "@/components/LeaveTeamButton";
import { Nav } from "@/components/Nav";
import { TeamPanel } from "@/components/TeamPanel";
import { requireUser } from "@/lib/auth/session";
import { getEffectivePlan } from "@/lib/billing/subscription";
import { prisma } from "@/lib/db";
import { getT } from "@/lib/i18n/server";
import {
  inviteLimit,
  listTeamSeats,
  seatsUsed,
} from "@/lib/team/seats";

export const metadata: Metadata = {
  title: "Equipo · Oryon",
  robots: { index: false, follow: false },
};

export const instant = false;

const STEPS = [
  "Escribe el correo del invitado y pulsa «Invitar».",
  "Copia el enlace y mándaselo. La invitación solo vale para ese correo.",
  "El invitado entra con su cuenta, pulsa «Unirme al equipo» y su plaza queda activa.",
  "Para retirarle el acceso, pulsa «Quitar» en su fila. Volverá a su plan anterior.",
];

export default async function TeamPage() {
  const t = await getT();
  const user = await requireUser();
  const effective = await getEffectivePlan(user.id);

  if (effective.planId !== "team" && effective.planId !== "ultimate") {
    return (
      <>
        <Nav />
        <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-6 py-16">
          <div className="card-shadow rounded-2xl border border-line bg-surface p-8 text-center sm:p-12">
            <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-accent">
              {t("Equipo")}
            </p>
            <h1 className="mt-4 font-display text-[clamp(28px,5vw,40px)] leading-tight tracking-tight text-ink">
              {t("El plan Equipo incluye 3 cuentas")}
            </h1>
            <p className="mx-auto mt-4 max-w-md text-[13px] leading-[1.8] text-muted">
              {t(
                "Pasa a Equipo para invitar a dos personas: cada una entra con su propia cuenta y comparte los límites del plan.",
              )}
            </p>
            <Link
              href="/precios"
              className="mt-7 inline-flex rounded-full bg-accent px-6 py-2.5 text-[13px] font-medium text-paper transition hover:bg-accent/90"
            >
              {t("Ver planes y precios")}
            </Link>
          </div>
        </main>
      </>
    );
  }

  if (effective.managedByTeam) {
    const membership = await prisma.teamMember.findFirst({
      where: { userId: user.id, acceptedAt: { not: null } },
      select: {
        id: true,
        owner: { select: { name: true, email: true } },
      },
    });
    const ownerLabel = membership?.owner.name ?? membership?.owner.email ?? "—";

    return (
      <>
        <Nav />
        <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-12">
          <section className="hero-glow card-shadow rounded-2xl border border-line bg-surface p-8 sm:p-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
                {t("Equipo")}
              </p>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-up/30 bg-up/[0.07] px-3 py-1 font-mono text-[9px] uppercase tracking-[0.12em] text-up">
                <span className="h-1.5 w-1.5 rounded-full bg-up" />
                {t("Plaza activa")}
              </span>
            </div>

            <h1 className="mt-4 font-display text-[clamp(30px,5vw,42px)] leading-tight tracking-tight text-ink">
              {t("Formas parte de un equipo")}
            </h1>
            <p className="mt-3 max-w-lg text-[13px] leading-[1.8] text-muted">
              {t("Tu plaza la gestiona")}{" "}
              <span className="text-ink">{ownerLabel}</span>.{" "}
              {t(
                "Disfrutas del plan Equipo, pero las invitaciones y la suscripción las controla el titular.",
              )}
            </p>

            <div className="mt-7 border-t border-line/70 pt-6">
              <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-muted/70">
                {t("Beneficios de tu plaza")}
              </p>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {[
                  "3 cuentas: tú y 2 invitados",
                  "100 estrategias y 50 despliegues",
                  "5.000 backtests al mes",
                  "2.000 llamadas de IA al mes",
                ].map((feature) => (
                  <li
                    key={feature}
                    className="flex items-start gap-2 rounded-lg border border-line/70 bg-surface-2/30 px-3 py-2 text-[11.5px] leading-relaxed text-ink/80"
                  >
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent" />
                    {t(feature)}
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/lab"
                className="rounded-full bg-accent px-6 py-2.5 text-[13px] font-medium text-paper transition hover:bg-accent/90"
              >
                {t("Laboratorio")}
              </Link>
              <Link
                href="/cuenta"
                className="rounded-full border border-line bg-surface px-6 py-2.5 text-[13px] text-ink transition hover:border-accent/40 hover:text-accent"
              >
                {t("Cuenta")}
              </Link>
            </div>

            {membership ? (
              <div className="mt-7 border-t border-line/70 pt-6">
                <p className="max-w-lg text-[11.5px] leading-relaxed text-muted">
                  {t(
                    "Si sales, perderás esta plaza y volverás a tu plan anterior.",
                  )}
                </p>
                <div className="mt-3">
                  <LeaveTeamButton membershipId={membership.id} />
                </div>
              </div>
            ) : null}
          </section>
        </main>
      </>
    );
  }

  const members = await listTeamSeats(user.id);
  const seats = members.map((member) => ({
    id: member.id,
    email: member.email,
    accepted: Boolean(member.acceptedAt),
  }));

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-12">
        <header className="flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
              {t("Equipo")}
            </p>
            <h1 className="mt-3 font-display text-[38px] leading-none tracking-tight text-ink">
              {effective.planId === "ultimate"
                ? t("Las 2 cuentas de tu plan Ultimate")
                : t("Las 3 cuentas de tu plan Equipo")}
            </h1>
            <p className="mt-3 max-w-xl text-[13px] leading-[1.8] text-muted">
              {effective.planId === "ultimate"
                ? t(
                    "Tu cuenta es la titular. Invita a una persona por correo: entra con su propia cuenta y su propio acceso a Oryon.",
                  )
                : t(
                    "Tu cuenta es la titular. Invita a dos personas por correo: cada una entra con su propia cuenta y su propio acceso a Oryon.",
                  )}
            </p>
          </div>
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-accent/30 bg-accent/[0.06] px-4 py-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-accent">
            {effective.planId === "ultimate"
              ? t("Plan Ultimate")
              : t("Plan Equipo")}
          </span>
        </header>

        <section className="mt-6">
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-accent">
              {t("Guía rápida")}
            </p>
            <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted/60">
              {t("Cómo invitar y administrar tu equipo")}
            </p>
          </div>
          <ol className="mt-3 grid gap-3 sm:grid-cols-2">
            {STEPS.map((step, index) => (
              <li
                key={step}
                className="flex gap-3 rounded-xl border border-line bg-surface p-4"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent/10 font-mono text-[10px] text-accent">
                  {index + 1}
                </span>
                <span className="text-[11.5px] leading-relaxed text-muted">
                  {t(step)}
                </span>
              </li>
            ))}
          </ol>
        </section>

        <TeamPanel
          seats={seats}
          seatsUsed={seatsUsed(members)}
          seatsTotal={inviteLimit(effective.planId) + 1}
          canInvite={members.length < inviteLimit(effective.planId)}
          ownerEmail={user.email}
        />
      </main>
    </>
  );
}
