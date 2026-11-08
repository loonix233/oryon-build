import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";
import { getT } from "@/lib/i18n/server";
import { AuthShell } from "@/components/AuthShell";
import { safeNextPath } from "@/lib/auth/next-path";
import { prisma } from "@/lib/db";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Crear cuenta") };
}

type RegisterSearchParams = Promise<{ next?: string | string[] }>;

const REGISTRATION_CLOSED = Boolean(
  (process.env.ORYON_ALLOWED_EMAIL ?? "").trim(),
);

/** App de escritorio: la primera cuenta cierra el registro para siempre. */
const SINGLE_USER = process.env.ORYON_SINGLE_USER === "true";

export default function RegisterPage({
  searchParams,
}: {
  searchParams: RegisterSearchParams;
}) {
  if (REGISTRATION_CLOSED) return <Closed />;

  // En la app de escritorio el estado depende de la base: se resuelve en la
  // petición, dentro de `<Suspense>`, y el armazón estático nunca enseña el
  // formulario de una instalación ya cerrada.
  return (
    <Suspense fallback={<Checking />}>
      <RegistrationGate searchParams={searchParams} />
    </Suspense>
  );
}

async function RegistrationGate({
  searchParams,
}: {
  searchParams: RegisterSearchParams;
}) {
  if (SINGLE_USER) {
    await connection();
    if ((await prisma.user.count()) > 0) return <Closed />;
  }
  return <OpenForm searchParams={searchParams} />;
}

async function Closed() {
  const t = await getT();

  return (
    <AuthShell
      eyebrow={t("acceso restringido")}
      title={t("Registro cerrado")}
      subtitle={t("Esta instalación es de un solo usuario. Entra con la cuenta del propietario; no se pueden crear cuentas nuevas.")}
      footer={
        <Link href="/login" className="text-accent transition hover:underline">
          Entrar
        </Link>
      }
    >
      <p className="text-[12.5px] leading-relaxed text-muted">
        {t("Si has llegado aquí por error, vuelve a la pantalla de acceso. El registro solo se abre en una instalación sin ninguna cuenta creada.")}
      </p>
    </AuthShell>
  );
}

async function Checking() {
  const t = await getT();

  return (
    <AuthShell
      eyebrow={t("acceso")}
      title="Oryon"
      subtitle={t("Comprobando el estado del registro…")}
      footer={<span className="text-muted">{t("Acceso privado")}</span>}
    >
      <p className="text-[12.5px] leading-relaxed text-muted">{t("Un momento.")}</p>
    </AuthShell>
  );
}

async function OpenForm({ searchParams }: { searchParams: RegisterSearchParams }) {
  const t = await getT();

  return (
    <AuthShell
      eyebrow={t("nueva cuenta")}
      title={t("Crear tu cuenta")}
      subtitle={t("Un correo y una contraseña. Las estrategias y despliegues quedan ligados solo a esta cuenta.")}
      footer={
        <>
          {t("¿Ya tienes cuenta?")}{" "}
          <Suspense fallback={<LoginLink />}>
            <LoginLinkWithNext searchParams={searchParams} />
          </Suspense>
        </>
      }
    >
      <AuthForm mode="register" />
    </AuthShell>
  );
}

async function LoginLink({ href = "/login" }) {
  const t = await getT();

  return (
    <Link href={href} className="text-accent transition hover:underline">
      {t("Entrar")}
    </Link>
  );
}

/**
 * `searchParams` solo se conoce en la petición. Leerlo dentro de `<Suspense>`
 * deja que el resto de la pantalla se prerenderice y el enlace llegue después.
 */
async function LoginLinkWithNext({
  searchParams,
}: {
  searchParams: RegisterSearchParams;
}) {
  const next = safeNextPath((await searchParams).next, "/lab");

  return <LoginLink href={`/login?next=${encodeURIComponent(next)}`} />;
}
