import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";
import { AuthShell } from "@/components/AuthShell";
import { safeNextPath } from "@/lib/auth/next-path";
import { prisma } from "@/lib/db";

export const metadata = {
  title: "Crear cuenta",
};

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

function Closed() {
  return (
    <AuthShell
      eyebrow="acceso restringido"
      title="Registro cerrado"
      subtitle="Esta instalación es de un solo usuario. Entra con la cuenta del propietario; no se pueden crear cuentas nuevas."
      footer={
        <Link href="/login" className="text-accent transition hover:underline">
          Entrar
        </Link>
      }
    >
      <p className="text-[12.5px] leading-relaxed text-muted">
        Si has llegado aquí por error, vuelve a la pantalla de acceso. El
        registro solo se abre en una instalación sin ninguna cuenta creada.
      </p>
    </AuthShell>
  );
}

function Checking() {
  return (
    <AuthShell
      eyebrow="acceso"
      title="Oryon"
      subtitle="Comprobando el estado del registro…"
      footer={<span className="text-muted">Acceso privado</span>}
    >
      <p className="text-[12.5px] leading-relaxed text-muted">Un momento.</p>
    </AuthShell>
  );
}

function OpenForm({ searchParams }: { searchParams: RegisterSearchParams }) {
  return (
    <AuthShell
      eyebrow="nueva cuenta"
      title="Crear tu cuenta"
      subtitle="Un correo y una contraseña. Las estrategias y despliegues quedan ligados solo a esta cuenta."
      footer={
        <>
          ¿Ya tienes cuenta?{" "}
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

function LoginLink({ href = "/login" }) {
  return (
    <Link href={href} className="text-accent transition hover:underline">
      Entrar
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
