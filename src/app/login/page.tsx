import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";
import { AuthShell } from "@/components/AuthShell";
import { safeNextPath } from "@/lib/auth/next-path";
import { prisma } from "@/lib/db";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Entrar") };
}

// El acceso directo de escritorio redirige en la petición; se permite que la
// ruta espere en vez de prerenderizar el formulario que nunca se va a ver.
export const instant = false;

type LoginSearchParams = Promise<{
  next?: string | string[];
  manual?: string | string[];
}>;

const REGISTRATION_CLOSED = Boolean(
  (process.env.ORYON_ALLOWED_EMAIL ?? "").trim(),
);

/** La app de escritorio entra sola: no hay pantalla de acceso. */
const DESKTOP_AUTOLOGIN = process.env.ORYON_DESKTOP_AUTOLOGIN === "true";

function firstValue(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: LoginSearchParams;
}) {
  const params = await searchParams;
  // `manual=1` lo usa la app cuando la cuenta tiene el segundo factor activo:
  // en ese caso no se entra solo y se muestra el formulario normal.
  const manual = firstValue(params.manual) === "1";

  if (DESKTOP_AUTOLOGIN && !manual) {
    // Se resuelve en la petición: así el armazón estático no enseña el formulario.
    await connection();
    redirect("/api/auth/desktop");
  }

  const initialEmail =
    DESKTOP_AUTOLOGIN && manual
      ? (
          await prisma.user.findFirst({
            orderBy: { createdAt: "asc" },
            select: { email: true },
          })
        )?.email
      : undefined;

  const t = await getT();

  return (
    <AuthShell
      eyebrow={t("acceso")}
      title={t("Entrar en Oryon")}
      subtitle={t("Entra para guardar estrategias, usar la IA, consultar tu historial y operar. El laboratorio puedes probarlo sin cuenta.")}
      footer={
        REGISTRATION_CLOSED ? (
          <span className="text-muted/70">
            {t("Instalación privada · acceso solo con la cuenta del propietario")}
          </span>
        ) : (
          <>
            {t("¿Todavía no tienes cuenta?")}{" "}
            <Suspense fallback={<RegisterLink />}>
              <RegisterLinkWithNext searchParams={searchParams} />
            </Suspense>
          </>
        )
      }
    >
      <AuthForm mode="login" initialEmail={initialEmail} />
    </AuthShell>
  );
}

async function RegisterLink({ href = "/register" }: { href?: string }) {
  const t = await getT();

  return (
    <Link href={href} className="text-accent transition hover:underline">
      {t("Crear una cuenta")}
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
