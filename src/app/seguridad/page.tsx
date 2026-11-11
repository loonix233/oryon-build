import Link from "next/link";
import type { Metadata } from "next";
import { Nav } from "@/components/Nav";
import { SiteFooter } from "@/components/SiteFooter";
import { getT } from "@/lib/i18n/server";
import { LEGAL } from "@/lib/legal/config";
import { seoMetadata } from "@/lib/seo/metadata";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return seoMetadata({
    path: "/seguridad",
    title: t("Seguridad"),
    description: t(
      "Cómo protege Oryon las sesiones, las claves de IA, el token del runner y los datos de trading. Contacto para reportar vulnerabilidades.",
    ),
    eyebrow: "seguridad",
  });
}

export default async function SecurityPage() {
  const t = await getT();

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-12">
        <header className="border-b border-line pb-6">
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
            {t("seguridad")}
          </p>
          <h1 className="mt-3 font-display text-[40px] leading-none tracking-tight text-ink">
            {t("Seguridad y datos")}
          </h1>
          <p className="mt-3 max-w-2xl text-[13px] leading-[1.8] text-muted">
            {t(
              "Oryon guarda estrategias y datos de ejecución. Esta página explica qué protege, qué no guarda y cómo reportar un problema.",
            )}
          </p>
        </header>

        <Section title={t("Sesiones y acceso")}>
          <p>
            {t(
              "Las sesiones usan una cookie httpOnly con un token aleatorio. En la base solo se guarda su SHA-256: una copia de la base no permite suplantar a nadie. Cambiar la contraseña invalida las sesiones abiertas.",
            )}
          </p>
          <p>
            {t(
              "Las rutas privadas comprueban la sesión en el servidor. Las mutaciones aceptan solo orígenes de confianza y las APIs sensibles tienen rate limit.",
            )}
          </p>
        </Section>

        <Section title={t("Secretos y credenciales")}>
          <ul>
            <li>
              {t(
                "Las contraseñas se guardan con hash scrypt, nunca en claro.",
              )}
            </li>
            <li>
              {t(
                "Las claves de IA se guardan cifradas y no se devuelven al navegador.",
              )}
            </li>
            <li>
              {t(
                "El token del runner se guarda como hash; el PC lo conserva en su carpeta de datos local.",
              )}
            </li>
            <li>
              {t(
                "El token del puente de MetaTrader 5 vive en el entorno local y no viaja al navegador.",
              )}
            </li>
            <li>
              {t(
                "Stripe gestiona el pago. Oryon no almacena números de tarjeta.",
              )}
            </li>
          </ul>
        </Section>

        <Section title={t("Cabeceras y navegador")}>
          <ul>
            <li>
              {t(
                "CSP con script-src-attr bloqueado, object-src none, frame-ancestors none y form-action self.",
              )}
            </li>
            <li>
              {t(
                "X-Frame-Options DENY, X-Content-Type-Options nosniff, Referrer-Policy strict-origin-when-cross-origin.",
              )}
            </li>
            <li>
              {t(
                "HSTS con preload cuando la petición llega por HTTPS.",
              )}
            </li>
            <li>
              {t(
                "Las respuestas de API llevan Cache-Control no-store para no dejar datos privados en cachés intermedias.",
              )}
            </li>
          </ul>
          <p className="mt-3">
            <Link href="/docs#seguridad" className="text-accent hover:underline">
              {t("Ver detalles técnicos en la documentación")} →
            </Link>
          </p>
        </Section>

        <Section title={t("Datos y privacidad")}>
          <ul>
            <li>
              {t(
                "Puedes exportar tus estrategias, despliegues, historial y seguimiento en JSON desde Cuenta. No incluye contraseñas, tokens de sesión ni claves privadas.",
              )}
            </li>
            <li>
              {t(
                "Puedes borrar la cuenta y los datos asociados; el borrado es en cascada.",
              )}
            </li>
            <li>
              {t(
                "Los perfiles públicos muestran solo el nombre visible, la bio y las estrategias que decidas publicar. Nunca el correo.",
              )}
            </li>
            <li>
              {t(
                "La ejecución local con MetaTrader 5 se hace desde tu PC, no desde el servidor web.",
              )}
            </li>
          </ul>
        </Section>

        <Section title={t("Reportar una vulnerabilidad")}>
          <p>
            {t(
              "Si encuentras un fallo de seguridad, escríbenos con pasos para reproducirlo. No publiques datos de terceros ni pruebas de denegación de servicio.",
            )}
          </p>
          <p className="mt-2">
            <a
              href={`mailto:${LEGAL.email}?subject=Seguridad%20Oryon`}
              className="text-accent hover:underline"
            >
              {LEGAL.email}
            </a>{" "}
            ·{" "}
            <a
              href="/.well-known/security.txt"
              className="text-accent hover:underline"
            >
              security.txt
            </a>
          </p>
        </Section>

        <Section title={t("Qué no prometemos")}>
          <p>
            {t(
              "Ningún sistema es invulnerable. Oryon reduce la superficie de ataque y hace explícitos los límites, pero no puede garantizar que un bróker, un proveedor de datos o una extensión del navegador se comporten correctamente.",
            )}
          </p>
        </Section>

        <p className="mt-8 flex flex-wrap gap-2">
          <Link
            href="/confianza"
            className="rounded-full border border-line px-4 py-2 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
          >
            {t("Metodología y límites")}
          </Link>
          <Link
            href="/estado"
            className="rounded-full border border-line px-4 py-2 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
          >
            {t("Estado del servicio")}
          </Link>
          <Link
            href="/docs"
            className="rounded-full border border-line px-4 py-2 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
          >
            {t("Documentación / API")}
          </Link>
        </p>
      </main>
      <SiteFooter />
    </>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-8 border-b border-line/70 pb-7">
      <h2 className="font-display text-[24px] leading-tight text-ink">
        {title}
      </h2>
      <div className="mt-3 space-y-2 text-[12.5px] leading-[1.85] text-muted [&_li]:relative [&_li]:pl-4 [&_li]:before:absolute [&_li]:before:left-0 [&_li]:before:top-[0.62em] [&_li]:before:h-1 [&_li]:before:w-1 [&_li]:before:rounded-full [&_li]:before:bg-accent-2/70">
        {children}
      </div>
    </section>
  );
}
