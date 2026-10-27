import Link from "next/link";
import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";
import { AuthShell } from "@/components/AuthShell";
import { safeNextPath } from "@/lib/auth/next-path";

export const metadata = {
  title: "Crear cuenta",
};

type RegisterSearchParams = Promise<{ next?: string | string[] }>;

const REGISTRATION_CLOSED = Boolean(
  (process.env.ORYON_ALLOWED_EMAIL ?? "").trim(),
);

export default function RegisterPage({
  searchParams,
}: {
  searchParams: RegisterSearchParams;
}) {
  if (REGISTRATION_CLOSED) {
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
          registro solo se abre quitando <code>ORYON_ALLOWED_EMAIL</code> del
          entorno del servidor.
        </p>
      </AuthShell>
    );
  }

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

function LoginLink({ href = "/login" }: { href?: string }) {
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
