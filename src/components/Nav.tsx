import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { LocaleMenu } from "@/components/LocaleMenu";
import { NavUser } from "@/components/NavUser";
import { ThemeToggle } from "@/components/ThemeToggle";
import { getT } from "@/lib/i18n/server";

const LINKS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/riesgo", label: "Riesgo" },
  { href: "/lab", label: "Laboratorio" },
  { href: "/strategies", label: "Estrategias" },
  { href: "/monitor", label: "Monitor" },
  { href: "/cartera", label: "Cartera" },
  { href: "/operador", label: "Operador" },
  { href: "/copy", label: "Copy" },
  { href: "/operar", label: "Despliegues" },
  { href: "/ejecucion", label: "Ejecución" },
  { href: "/bot", label: "Piloto" },
];

/** Secciones que solo existen en la web, no en la app de escritorio. */
const WEB_ONLY = new Set(["/dashboard", "/riesgo", "/copy", "/bot"]);

export async function Nav() {
  const t = await getT();
  const desktop = process.env.ORYON_DESKTOP_AUTOLOGIN === "true";
  const links = desktop
    ? LINKS
    : LINKS.filter((link) => !WEB_ONLY.has(link.href));

  const moreMenu = (
    <details
      className={
        desktop
          ? "relative hidden lg:block"
          : "relative -ml-2 hidden lg:block xl:-ml-3"
      }
    >
      <summary
        className={
          desktop
            ? "flex h-9 cursor-pointer list-none items-center rounded-full bg-accent px-4 text-[12px] font-medium text-paper transition hover:bg-accent/90 marker:content-none"
            : "flex h-8 cursor-pointer list-none items-center rounded-full border border-line px-3 text-[11px] text-muted transition hover:text-ink marker:content-none"
        }
      >
        {t("Más")}
      </summary>
      <div className="absolute right-0 z-40 mt-2 w-52 rounded-xl border border-line bg-paper p-2 shadow-xl">
        {[
          { href: "/alertas", label: "Avisos" },
          { href: "/diario", label: "Diario" },
          { href: "/equipo", label: "Equipo" },
          { href: "/integraciones", label: "Integraciones" },
          { href: "/legal", label: "Legal" },
          { href: "/contacto", label: "Contacto" },
          { href: "/biblioteca", label: "Explorar biblioteca" },
          { href: "/aprender", label: "Aprender" },
          { href: "/glosario", label: "Glosario" },
          { href: "/blog", label: "Blog técnico" },
          { href: "/precios", label: "Precios" },
          { href: "/confianza", label: "Confianza" },
          { href: "/estado", label: "Estado" },
          { href: "/seguridad", label: "Seguridad" },
          { href: "/docs", label: "Docs / API" },
        ].map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="block rounded-lg px-3 py-2 text-[12px] text-muted transition hover:bg-surface-2 hover:text-ink"
          >
            {t(link.label)}
          </Link>
        ))}
      </div>
    </details>
  );

  return (
    <header className="sticky top-0 z-20 border-b border-line/70 bg-paper/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-6">
        <Link href="/" className="group flex shrink-0 items-center gap-2">
          <Image
            src="/icon-192.png"
            alt=""
            width={28}
            height={28}
            className="h-7 w-7 rounded-full"
            priority
          />
          <span className="font-display text-[28px] leading-none tracking-tight text-ink">
            Oryon
          </span>
        </Link>

        <div
          className={
            desktop ? "contents" : "ml-auto flex items-center gap-4"
          }
        >
          {/* Escritorio: enlaces en línea. En móvil se pliegan en «Menú». */}
          <nav className="hidden items-center gap-4 text-[13px] text-muted lg:flex xl:gap-6">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="transition-colors hover:text-ink"
            >
              {t(link.label)}
            </Link>
          ))}
          {desktop ? null : (
            <>
              <span className="h-4 w-px bg-line" />
              <Link
                href="/descargar"
                className="rounded-full bg-accent px-4 py-1.5 text-[12px] font-medium text-paper transition hover:bg-accent/90"
              >
                {t("Descargar")}
              </Link>
            </>
          )}
          {desktop ? null : moreMenu}
        </nav>

        <div className="flex items-center gap-2">
          {desktop ? (
            <>
              <span
                aria-hidden
                className="mx-2 hidden h-5 w-px bg-line/80 lg:block"
              />
              {moreMenu}
            </>
          ) : null}
          <LocaleMenu compact />
          <ThemeToggle />
          <Suspense
            fallback={
              <span className="h-7 w-24 animate-pulse rounded-full bg-surface-2" />
            }
          >
            <NavUser />
          </Suspense>

          <details className="relative lg:hidden">
            <summary className="flex h-8 w-8 cursor-pointer list-none items-center justify-center rounded-full border border-line text-[11px] text-muted marker:content-none">
              <span aria-hidden>☰</span>
              <span className="sr-only">{t("Menú")}</span>
            </summary>
            <div className="absolute right-0 z-40 mt-2 w-56 rounded-xl border border-line bg-paper p-2 shadow-xl">
              {links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="block rounded-lg px-3 py-2 text-[13px] text-muted transition hover:bg-surface-2 hover:text-ink"
                >
                  {t(link.label)}
                </Link>
              ))}
              <Link
                href="/biblioteca"
                className="block rounded-lg px-3 py-2 text-[13px] text-muted transition hover:bg-surface-2 hover:text-ink"
              >
                {t("Explorar biblioteca")}
              </Link>
              <Link
                href="/alertas"
                className="block rounded-lg px-3 py-2 text-[13px] text-muted transition hover:bg-surface-2 hover:text-ink"
              >
                {t("Avisos")}
              </Link>
              <Link
                href="/diario"
                className="block rounded-lg px-3 py-2 text-[13px] text-muted transition hover:bg-surface-2 hover:text-ink"
              >
                {t("Diario")}
              </Link>
              <Link
                href="/aprender"
                className="block rounded-lg px-3 py-2 text-[13px] text-muted transition hover:bg-surface-2 hover:text-ink"
              >
                {t("Aprender")}
              </Link>
              <Link
                href="/integraciones"
                className="block rounded-lg px-3 py-2 text-[13px] text-muted transition hover:bg-surface-2 hover:text-ink"
              >
                {t("Integraciones")}
              </Link>
              <Link
                href="/legal"
                className="block rounded-lg px-3 py-2 text-[13px] text-muted transition hover:bg-surface-2 hover:text-ink"
              >
                {t("Legal")}
              </Link>
              <Link
                href="/contacto"
                className="block rounded-lg px-3 py-2 text-[13px] text-muted transition hover:bg-surface-2 hover:text-ink"
              >
                {t("Contacto")}
              </Link>
              <Link
                href="/precios"
                className="block rounded-lg px-3 py-2 text-[13px] text-muted transition hover:bg-surface-2 hover:text-ink"
              >
                {t("Precios")}
              </Link>
              <Link
                href="/confianza"
                className="block rounded-lg px-3 py-2 text-[13px] text-muted transition hover:bg-surface-2 hover:text-ink"
              >
                {t("Confianza, estado y docs")}
              </Link>
              {desktop ? null : (
                <Link
                  href="/descargar"
                  className="mt-1 block rounded-lg bg-accent px-3 py-2 text-center text-[12px] font-medium text-paper"
                >
                  {t("Descargar")}
                </Link>
              )}
            </div>
          </details>
        </div>
        </div>
      </div>
    </header>
  );
}
