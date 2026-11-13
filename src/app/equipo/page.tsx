import type { Metadata } from "next";
import Link from "next/link";
import { Nav } from "@/components/Nav";
import { TeamPanel } from "@/components/TeamPanel";
import { requireUser } from "@/lib/auth/session";
import { getEffectivePlan } from "@/lib/billing/subscription";
import { prisma } from "@/lib/db";
import { getT } from "@/lib/i18n/server";
import {
  TEAM_INVITES,
  TEAM_SEATS,
  listTeamSeats,
  seatsUsed,
} from "@/lib/team/seats";

export const metadata: Metadata = {
  title: "Equipo · Oryon",
  robots: { index: false, follow: false },
};

export const instant = false;

export default async function TeamPage() {
  const t = await getT();
  const user = await requireUser();

  const effective = await getEffectivePlan(user.id);

  if (effective.planId !== "team") {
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
      select: { owner: { select: { name: true, email: true } } },
    });
    const ownerLabel = membership?.owner.name ?? membership?.owner.email ?? "—";
    return (
      <>
        <Nav />
        <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-12">
          <header className="border-b border-line pb-6">
            <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
              {t("Equipo")}
            </p>
            <h1 className="mt-3 font-display text-[36px] leading-none tracking-tight text-ink">
              {t("Formas parte de un equipo")}
            </h1>
            <p className="mt-3 max-w-xl text-[13px] leading-[1.8] text-muted">
              {t("Tu plaza la gestiona")} {ownerLabel}.{" "}
              {t(
                "Disfrutas del plan Equipo, pero las invitaciones y la suscripción las controla el titular.",
              )}
            </p>
          </header>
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
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-12">
        <header className="border-b border-line pb-6">
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
            {t("Equipo")}
          </p>
          <h1 className="mt-3 font-display text-[36px] leading-none tracking-tight text-ink">
            {t("Las 3 cuentas de tu plan Equipo")}
          </h1>
          <p className="mt-3 max-w-xl text-[13px] leading-[1.8] text-muted">
            {t(
              "Tu cuenta es la titular. Invita a dos personas por correo: cada una entra con su propia cuenta y su propio acceso a Oryon.",
            )}
          </p>
        </header>

        <section className="mt-6 rounded-xl border border-accent/25 bg-accent/[0.04] p-5">
          <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-accent">
            {t("Guía rápida")}
          </p>
          <h2 className="mt-2 font-display text-[20px] leading-tight text-ink">
            {t("Cómo invitar y administrar tu equipo")}
          </h2>
          <ol className="mt-4 flex flex-col gap-3 text-[12px] leading-relaxed text-muted">
            <li className="flex gap-3">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent/10 font-mono text-[9px] text-accent">
                1
              </span>
              <span>
                {t(
                  "Escribe el correo del invitado y pulsa «Invitar».",
                )}
              </span>
            </li>
            <li className="flex gap-3">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent/10 font-mono text-[9px] text-accent">
                2
              </span>
              <span>
                {t(
                  "Copia el enlace y mándaselo. La invitación solo vale para ese correo.",
                )}
              </span>
            </li>
            <li className="flex gap-3">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent/10 font-mono text-[9px] text-accent">
                3
              </span>
              <span>
                {t(
                  "El invitado entra con su cuenta, pulsa «Unirme al equipo» y su plaza queda activa.",
                )}
              </span>
            </li>
            <li className="flex gap-3">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent/10 font-mono text-[9px] text-accent">
                4
              </span>
              <span>
                {t(
                  "Para retirarle el acceso, pulsa «Quitar» en su fila. Volverá a su plan anterior.",
                )}
              </span>
            </li>
          </ol>
        </section>

        <TeamPanel
          seats={seats}
          seatsUsed={seatsUsed(members)}
          seatsTotal={TEAM_SEATS}
          canInvite={members.length < TEAM_INVITES}
        />
      </main>
    </>
  );
}
