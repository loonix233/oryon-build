import Link from "next/link";
import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";
import { AuthShell } from "@/components/AuthShell";
import { safeNextPath } from "@/lib/auth/next-path";

export const metadata = {
  title: "Entrar",
};

type LoginSearchParams = Promise<{ next?: string | string[] }>;

const REGISTRATION_CLOSED = Boolean(
  (process.env.ORYON_ALLOWED_EMAIL ?? "").trim(),
);

export default function LoginPage({
  searchParams,
}: {
  searchParams: LoginSearchParams;
}) {
  return (
    <AuthShell
      eyebrow="acceso"
      title="Entrar en Oryon"
      subtitle="Entra para guardar estrategias, usar la IA, consultar tu historial y operar. El laboratorio puedes probarlo sin cuenta."
      footer={
        REGISTRATION_CLOSED ? (
          <span className="text-muted/70">
            Instalación privada · acceso solo con la cuenta del propietario
          </span>
        ) : (
          <>
            ¿Todavía no tienes cuenta?{" "}
            <Suspense fallback={<RegisterLink />}>
              <RegisterLinkWithNext searchParams={searchParams} />
            </Suspense>
          </>
        )
      }
    >
      <AuthForm mode="login" />
    </AuthShell>
  );
}

function RegisterLink({ href = "/register" }: { href?: string }) {
  return (
    <Link href={href} className="text-accent transition hover:underline">
      Crear una cuenta
    </Link>
  );
}

/**
 * `searchParams` solo se conoce en la petición. Leerlo dentro de `<Suspense>`
 * deja que el resto de la pantalla se prerenderice y el enlace llegue después.
 */
async function RegisterLinkWithNext({
  searchParams,
}: {
  searchParams: LoginSearchParams;
}) {
  const next = safeNextPath((await searchParams).next, "/lab");

  return <RegisterLink href={`/register?next=${encodeURIComponent(next)}`} />;
}
