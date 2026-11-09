import Link from "next/link";
import { getT } from "@/lib/i18n/server";

export async function SiteFooter() {
  const t = await getT();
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
  ];

  return (
    <footer className="mt-auto border-t border-line/70">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-6 py-10 text-[11px] text-muted sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-mono uppercase tracking-[0.14em]">
          <span>Oryon · v0.1.0</span>
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="transition hover:text-accent"
            >
              {t(link.label)}
            </Link>
          ))}
        </div>
        <span className="max-w-md leading-relaxed sm:text-right">
          {t(
            "El rendimiento pasado no garantiza resultados futuros. Herramienta de análisis, no asesoramiento financiero.",
          )}
        </span>
      </div>
    </footer>
  );
}
