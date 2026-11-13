import type { Metadata } from "next";
import Link from "next/link";
import { AcceptTeamInvite } from "@/components/AcceptTeamInvite";
import { Nav } from "@/components/Nav";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { getT } from "@/lib/i18n/server";

export const metadata: Metadata = {
  title: "Invitación de equipo · Oryon",
  robots: { index: false, follow: false },
};

export const instant = false;

export default async function AcceptInvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const t = await getT();
  const user = await requireUser();
  const { token } = await params;

  const member = await prisma.teamMember.findUnique({
    where: { token },
    select: {
      email: true,
      acceptedAt: true,
      owner: { select: { name: true, email: true } },
    },
  });

  const ownerLabel = member?.owner.name ?? member?.owner.email ?? "—";
  const matches =
    member && member.email.toLowerCase() === user.email.toLowerCase();

  return (
    <>
      <Nav />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-6 py-16">
        <div className="card-shadow rounded-2xl border border-line bg-surface p-8 sm:p-12">
          <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-accent">
            {t("Invitación")}
          </p>
          <h1 className="mt-3 font-display text-[clamp(28px,5vw,40px)] leading-tight tracking-tight text-ink">
            {t("Te han invitado al equipo de")} {ownerLabel}
          </h1>

          {!member && (
            <p className="mt-4 text-[13px] leading-relaxed text-muted">
              {t("La invitación no existe o ha caducado.")}
            </p>
          )}

          {member && !matches && (
            <p className="mt-4 text-[13px] leading-relaxed text-muted">
              {t("Esta invitación es para")} {member.email}.{" "}
              {t("Entra con esa cuenta para aceptarla.")}
            </p>
          )}

          {member && matches && member.acceptedAt && (
            <>
              <p className="mt-4 text-[13px] leading-relaxed text-muted">
                {t("Ya formas parte de este equipo.")}
              </p>
              <Link
                href="/equipo"
                className="mt-5 inline-flex rounded-full bg-accent px-6 py-2.5 text-[13px] font-medium text-paper transition hover:bg-accent/90"
              >
                {t("Ver mi equipo")}
              </Link>
            </>
          )}

          {member && matches && !member.acceptedAt && (
            <>
              <p className="mt-4 max-w-lg text-[13px] leading-relaxed text-muted">
                {t(
                  "Al aceptar entrarás en el plan Equipo con tu propia cuenta. No compartes contraseña ni datos con el titular.",
                )}
              </p>
              <div className="mt-6">
                <AcceptTeamInvite token={token} />
              </div>
            </>
          )}
        </div>
      </main>
    </>
  );
}
