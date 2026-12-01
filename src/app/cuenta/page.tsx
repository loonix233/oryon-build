import { Suspense } from "react";
import { Nav } from "@/components/Nav";
import { LogoutButton } from "@/components/LogoutButton";
import { PageHelp } from "@/components/PageHelp";
import { requireUser } from "@/lib/auth/session";
import { isOperatorUser } from "@/lib/auth/operator";
import { prisma } from "@/lib/db";
import { AccountPanel } from "@/components/AccountPanel";
import { TwoFactorPanel } from "@/components/TwoFactorPanel";
import { DesktopPanel } from "@/components/DesktopPanel";
import { PreferencesPanel } from "@/components/PreferencesPanel";
import { PwaInstallCard } from "@/components/PwaInstallCard";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Cuenta") };
}

/** En la app de escritorio no hay pantalla de acceso: «Salir» no aplica. */
const DESKTOP_AUTOLOGIN = process.env.ORYON_DESKTOP_AUTOLOGIN === "true";

type CuentaSearchParams = Promise<{ verificar?: string | string[] }>;

export default async function CuentaPage({
  searchParams,
}: {
  searchParams: CuentaSearchParams;
}) {
  const t = await getT();

  return (
    <>
      <Nav />

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-12">
        <header className="mb-10 flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
              <span className="h-px w-6 bg-accent/40" />
              {t("cuenta")}
            </p>
            <h1 className="mt-3 font-display text-[clamp(40px,7vw,72px)] leading-[0.95] tracking-tight text-ink">
              {t("Mi cuenta")}
            </h1>
            <p className="mt-4 max-w-2xl text-[14px] leading-[1.9] text-muted">
              {t(
                "Gestiona la contraseña, exporta tus datos o borra la cuenta en local.",
              )}
            </p>
          </div>
        </header>

        <PageHelp
          title={t("Tu cuenta y tus datos")}
          intro={t(
            "Oryon guarda lo mínimo: tu correo, tus estrategias, tus despliegues y las señales que sigues. Aquí puedes verificar el correo, cambiar la contraseña o llevarte todo.",
          )}
          items={[
            {
              title: t("Verificación"),
              body: t(
                "El enlace llega por correo y caduca en 24 horas. Sin verificar puedes usar el laboratorio, pero no enviar correos ni recuperar la cuenta.",
              ),
            },
            {
              title: t("Contraseña"),
              body: t(
                "Al cambiarla se cierran las sesiones abiertas en otros dispositivos. La contraseña se guarda con hash, nunca en claro.",
              ),
            },
            {
              title: t("Exportar"),
              body: t(
                "Descarga un JSON con tus estrategias, versiones, despliegues y seguimiento. Es tuyo y puedes importarlo en otra instalación.",
              ),
            },
            {
              title: t("Borrar"),
              body: t(
                "Elimina la cuenta y todo lo asociado tras confirmar con correo y contraseña. No se puede deshacer.",
              ),
            },
          ]}
        />

        <Suspense fallback={<Banner />}>
          <VerificationNotice searchParams={searchParams} />
        </Suspense>

        <PwaInstallCard />

        <DesktopPanel />

        <PreferencesPanel />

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

        <section className="mt-6 rounded-xl border border-line bg-surface p-5">
          <h2 className="font-display text-[22px] leading-tight text-ink">
            {t("Sesión")}
          </h2>
          <p className="mt-1.5 max-w-2xl text-[12px] leading-relaxed text-muted">
            {DESKTOP_AUTOLOGIN
              ? t(
                  "En la app, al salir se desactiva el acceso automático. Podrás volver a entrar con tu correo y contraseña, y reactivarlo en Cuenta → Escritorio.",
                )
              : t(
                  "Cierra la sesión en este navegador. Tus estrategias y tus datos se quedan guardados en tu cuenta.",
                )}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <LogoutButton />
          </div>
        </section>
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

  const t = await getT();

  return (
    <div className="mb-6 rounded-xl border border-accent/30 bg-accent/5 px-5 py-4 text-[12.5px] leading-relaxed text-ink">
      {t(
        "Te hemos enviado un correo para verificar la cuenta. Abre el enlace y quedará confirmada; si no llega, puedes reenviarlo aquí abajo.",
      )}
    </div>
  );
}

async function Account() {
  const user = await requireUser();
  // El correo de salida es del operador del despliegue (la web). En la app de
  // escritorio esa tarjeta no se muestra, igual que a un usuario de la web.
  const canManageMail =
    process.env.ORYON_SINGLE_USER !== "true" && (await isOperatorUser(user));

  const counts = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      twoFactorEnabledAt: true,
      twoFactorRecoveryCodes: true,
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
    <>
      <TwoFactorPanel
        initial={{
          enabled: Boolean(counts?.twoFactorEnabledAt),
          enabledAt: counts?.twoFactorEnabledAt?.toISOString() ?? null,
          recoveryCodesRemaining:
            counts?.twoFactorRecoveryCodes.split(",").filter(Boolean).length ?? 0,
        }}
      />
      <AccountPanel
        user={{
          id: user.id,
          email: user.email,
          name: user.name,
          emailVerifiedAt: user.emailVerifiedAt,
        }}
        stats={stats}
        canManageMail={canManageMail}
      />
    </>
  );
}
