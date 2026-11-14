import Link from "next/link";
import { Nav } from "@/components/Nav";
import { SiteFooter } from "@/components/SiteFooter";
import { LEGAL, legalIdentityComplete } from "@/lib/legal/config";
import { getLocale, getT } from "@/lib/i18n/server";

const LEGAL_LINKS = [
  { href: "/legal/aviso-legal", label: "Aviso legal" },
  { href: "/legal/terminos", label: "Términos" },
  { href: "/legal/privacidad", label: "Privacidad" },
  { href: "/legal/cookies", label: "Cookies" },
  { href: "/legal/reembolsos", label: "Reembolsos y cancelación" },
];

export async function LegalShell({
  title,
  eyebrow,
  intro,
  englishSummary,
  children,
}: {
  title: string;
  eyebrow: string;
  intro: string;
  /** Resumen de cortesía; no sustituye a la versión española vinculante. */
  englishSummary?: string[];
  children: React.ReactNode;
}) {
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  const showEnglish = locale === "en" && Boolean(englishSummary?.length);
  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-12">
        <nav className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[9px] uppercase tracking-[0.14em] text-muted/70">
          <Link href="/legal" className="transition hover:text-accent">
            {t("Legal")}
          </Link>
          {LEGAL_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="transition hover:text-accent"
            >
              {t(link.label)}
            </Link>
          ))}
        </nav>

        <header className="mt-6 border-b border-line pb-6">
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
            {t(eyebrow)}
          </p>
          <h1 className="mt-3 font-display text-[38px] leading-[1.05] tracking-tight text-ink sm:text-[44px]">
            {t(title)}
          </h1>
          <p className="mt-4 max-w-3xl text-[13.5px] leading-[1.85] text-muted">
            {t(intro)}
          </p>
          <p className="mt-3 font-mono text-[9px] uppercase tracking-[0.14em] text-muted/60">
            {t("Versión")} {LEGAL.version} · {t("actualizado")} {LEGAL.updatedAt}
          </p>
        </header>

        {process.env.NODE_ENV !== "production" &&
          !legalIdentityComplete() && (
          <div className="mt-5 rounded-xl border border-accent-2/30 bg-accent-2/[0.05] px-4 py-3 text-[11.5px] leading-relaxed text-accent-2">
            <strong>{t("Antes de publicar")}:</strong>{" "}
            {t(
              "faltan los datos del titular. Configura ORYON_LEGAL_NAME, ORYON_LEGAL_ADDRESS, ORYON_LEGAL_EMAIL y, si aplica, ORYON_LEGAL_VAT_ID. Estos textos son plantillas y deben revisarse con un profesional de tu país.",
            )}
          </div>
        )}

        {showEnglish ? (
          <div className="mt-6 rounded-xl border border-accent/25 bg-accent/[0.035] p-5">
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-accent">
              English courtesy summary
            </p>
            <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
              This is a convenience summary, not a full legal translation. The
              Spanish version is the binding one and prevails in case of
              discrepancy.
            </p>
            <ul className="mt-3 space-y-2 text-[12px] leading-relaxed text-ink/80">
              {englishSummary?.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent-2/70" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[11px] text-muted">
              Read the full binding version in{" "}
              <Link
                href="?lang=es"
                className="text-accent underline underline-offset-2"
              >
                Spanish
              </Link>
              . For a reviewed translation in another language, contact{" "}
              <a
                href={`mailto:${LEGAL.email}`}
                className="text-accent underline underline-offset-2"
              >
                {LEGAL.email}
              </a>
              .
            </p>
          </div>
        ) : (
          <>
            {locale !== "es" && (
              <p className="mt-5 rounded-lg border border-line bg-surface px-3 py-2 text-[10.5px] leading-relaxed text-muted">
                The binding legal text is in Spanish. A full translation is
                available on request at {LEGAL.email}.
              </p>
            )}
            <div className="mt-7 flex flex-col gap-7">{children}</div>
          </>
        )}

        <p className="mt-9 rounded-xl border border-line bg-surface px-4 py-3 text-[11px] leading-relaxed text-muted">
          {t("Titular")}: {LEGAL.operator || LEGAL.tradeName}
          {LEGAL.address ? ` · ${LEGAL.address}` : ""}
          {" · "}
          <a href={`mailto:${LEGAL.email}`} className="text-accent hover:underline">
            {LEGAL.email}
          </a>
          {LEGAL.vatId ? ` · ${t("NIF/VAT")}: ${LEGAL.vatId}` : ""}
        </p>
        <p className="mt-2 text-[10px] leading-relaxed text-muted/60">
          {t(
            "Los textos están en español. Si contratas desde otro país, puedes pedir una traducción y se aplicarán igualmente las normas imperativas de tu lugar de residencia.",
          )}
        </p>
      </main>
      <SiteFooter />
    </>
  );
}

export function LegalSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2 className="font-display text-[24px] leading-tight text-ink">
        {title}
      </h2>
      <div className="mt-2 space-y-3 text-[12.5px] leading-[1.9] text-muted [&_li]:relative [&_li]:pl-4 [&_li]:before:absolute [&_li]:before:left-0 [&_li]:before:top-[0.62em] [&_li]:before:h-1 [&_li]:before:w-1 [&_li]:before:rounded-full [&_li]:before:bg-accent-2/70">
        {children}
      </div>
    </section>
  );
}
