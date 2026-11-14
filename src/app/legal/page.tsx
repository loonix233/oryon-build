import Link from "next/link";
import type { Metadata } from "next";
import { LegalShell } from "@/components/legal/LegalShell";
import { LEGAL } from "@/lib/legal/config";
import { seoMetadata } from "@/lib/seo/metadata";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  return seoMetadata({
    path: "/legal",
    title: "Legal",
    description:
      "Términos, privacidad, cookies, reembolsos y aviso legal de Oryon.",
    eyebrow: "legal",
  });
}

const PAGES = [
  {
    href: "/legal/terminos",
    title: "Términos del servicio",
    body: "Qué es Oryon, cómo se contrata, qué puedes esperar y qué límites tiene.",
  },
  {
    href: "/legal/privacidad",
    title: "Privacidad",
    body: "Qué datos tratamos, con qué base legal, quién los recibe y cómo ejercer tus derechos.",
  },
  {
    href: "/legal/cookies",
    title: "Cookies",
    body: "Solo cookies esenciales de sesión e idioma. Sin publicidad ni analítica de terceros.",
  },
  {
    href: "/legal/reembolsos",
    title: "Reembolsos y cancelación",
    body: "Cómo cancelar, cómo funciona el derecho de desistimiento y cuándo procede un reembolso.",
  },
  {
    href: "/legal/aviso-legal",
    title: "Aviso legal",
    body: "Datos del titular, contacto, hosting, propiedad intelectual y resolución de conflictos.",
  },
];

export default function LegalHub() {
  return (
    <LegalShell
      title="Legal, claro"
      eyebrow="legal"
      intro="Las reglas del servicio, qué hacemos con tus datos y cómo cancelar. Sin párrafos infinitos ni letra pequeña escondida."
      englishSummary={[
        "Oryon is a trading strategy analysis and backtesting tool, not a broker or financial adviser.",
        "The current desktop beta is free and invitation-only; it has no SLA and basic email support.",
        "You keep ownership of your strategies. The public library is moderated and you can report content.",
        "The legal documents cover terms, privacy, cookies, refunds/cancellation and legal notice.",
        "The binding versions are in Spanish; English summaries are provided for convenience.",
      ]}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {PAGES.map((page) => (
          <Link
            key={page.href}
            href={page.href}
            className="group rounded-xl border border-line bg-surface p-5 transition hover:-translate-y-0.5 hover:border-accent/30"
          >
            <h2 className="font-display text-[23px] leading-tight text-ink transition group-hover:text-accent">
              {page.title}
            </h2>
            <p className="mt-2 text-[12px] leading-relaxed text-muted">
              {page.body}
            </p>
          </Link>
        ))}
      </div>

      <section className="rounded-xl border border-accent/25 bg-accent/[0.035] p-5 text-[12px] leading-relaxed text-muted">
        <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-accent">
          Titular
        </p>
        <p className="mt-2 text-ink/85">{LEGAL.operator || LEGAL.tradeName}</p>
        <p>{LEGAL.address || LEGAL.country}</p>
        <p>
          {LEGAL.email}
          {LEGAL.vatId ? ` · NIF/VAT ${LEGAL.vatId}` : ""}
        </p>
        <p className="mt-3 text-[11px] text-muted/70">
          Estos documentos son una base operativa, no asesoramiento jurídico.
          Antes de vender en un país nuevo, revisa las normas locales de
          consumo, impuestos y protección de datos con un profesional.
        </p>
      </section>
    </LegalShell>
  );
}
