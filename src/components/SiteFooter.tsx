import Image from "next/image";
import Link from "next/link";
import { CookiePreferencesButton } from "@/components/CookiePreferencesButton";
import { APP_VERSION } from "@/lib/app-version";
import { getT } from "@/lib/i18n/server";

export async function SiteFooter() {
  const t = await getT();
  const desktop = process.env.ORYON_DESKTOP_AUTOLOGIN === "true";
  const links = [
    { href: "/aprender", label: "Aprender" },
    { href: "/glosario", label: "Glosario" },
    { href: "/biblioteca", label: "Biblioteca" },
    { href: "/precios", label: "Precios" },
    { href: "/confianza", label: "Confianza" },
    { href: "/estado", label: "Estado" },
    { href: "/seguridad", label: "Seguridad" },
    { href: "/docs", label: "Documentación" },
    { href: "/descargar", label: "Descargar" },
    { href: "/contacto", label: "Contacto" },
  ];
  const legal = [
    { href: "/legal/terminos", label: "Términos" },
    { href: "/legal/privacidad", label: "Privacidad" },
    { href: "/legal/cookies", label: "Cookies" },
    { href: "/legal/reembolsos", label: "Reembolsos" },
    { href: "/legal/aviso-legal", label: "Aviso legal" },
  ];

  return (
    <footer className="mt-auto border-t border-line/70">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-6 py-10 text-[11px] text-muted">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-mono uppercase tracking-[0.14em]">
          <span className="flex items-center gap-2">
            <Image
              src="/icon-192.png"
              alt=""
              width={16}
              height={16}
              className="h-4 w-4 rounded-full"
            />
            <span>Oryon · v{APP_VERSION}</span>
          </span>
          {links
            .filter((link) => !(desktop && link.href === "/descargar"))
            .map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="transition hover:text-accent"
              >
                {t(link.label)}
              </Link>
            ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[9px] uppercase tracking-[0.12em] text-muted/60">
            {legal.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="transition hover:text-accent"
              >
                {t(link.label)}
              </Link>
            ))}
            <CookiePreferencesButton />
          </div>
          <span className="max-w-md leading-relaxed sm:text-right">
            {t(
              "El rendimiento pasado no garantiza resultados futuros. Herramienta de análisis, no asesoramiento financiero.",
            )}
          </span>
        </div>
      </div>
    </footer>
  );
}
