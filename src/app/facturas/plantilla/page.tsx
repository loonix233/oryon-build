import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Nav } from "@/components/Nav";
import { PrintButton } from "@/components/PrintButton";
import { requireUser } from "@/lib/auth/session";
import { getEffectivePlan } from "@/lib/billing/subscription";
import { formatNumber } from "@/lib/format";
import { LEGAL, legalIdentityComplete } from "@/lib/legal/config";
import { getT } from "@/lib/i18n/server";

export const metadata: Metadata = {
  title: "Plantilla de factura · Oryon",
  robots: { index: false, follow: false },
};

export const instant = false;

const VAT_RATE = 0.21;

function money(value: number): string {
  return `${formatNumber(value, 2)} €`;
}

export default async function InvoiceTemplatePage() {
  const t = await getT();
  const user = await requireUser();
  const effective = await getEffectivePlan(user.id);
  const plan = effective.planId === "free" ? "pro" : effective.planId;
  const planName = plan === "team" ? "Oryon Equipo" : "Oryon Pro";
  const gross = plan === "team" ? 20 : 10;
  const base = gross / (1 + VAT_RATE);
  const vat = gross - base;

  const now = new Date();
  const invoiceNumber = `ORY-${now.getFullYear()}-0001`;
  const issueDate = new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(now);
  const period = new Intl.DateTimeFormat("es-ES", {
    month: "long",
    year: "numeric",
  }).format(now);

  const missingIdentity = !legalIdentityComplete();

  return (
    <>
      <style>{`
        @media print {
          @page { size: A4; margin: 14mm; }
          body { background: #fff !important; }
          .invoice-print { box-shadow: none !important; border: 0 !important; }
        }
      `}</style>

      <div className="print:hidden">
        <Nav />
      </div>

      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-accent">
              {t("Facturación")}
            </p>
            <h1 className="mt-2 font-display text-[28px] leading-tight text-ink">
              {t("Plantilla de factura")}
            </h1>
            <p className="mt-1 text-[12px] text-muted">
              {t(
                "Así se verá la factura que emite Oryon. Imprímela o guárdala como PDF.",
              )}
            </p>
          </div>
          <PrintButton />
        </header>

        {missingIdentity && (
          <div className="mb-6 rounded-xl border border-accent-2/30 bg-accent-2/[0.06] px-4 py-3 text-[11.5px] leading-relaxed text-accent-2 print:hidden">
            {t(
              "Faltan datos fiscales del emisor. Configura ORYON_LEGAL_NAME, ORYON_LEGAL_ADDRESS y ORYON_LEGAL_VAT_ID antes de emitir facturas reales.",
            )}
          </div>
        )}

        <article className="invoice-print card-shadow rounded-2xl border border-line bg-white p-8 text-[12px] text-[#1b1a17] sm:p-10">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="flex items-center gap-3">
              <Image
                src="/icon-192.png"
                alt=""
                width={44}
                height={44}
                className="h-11 w-11 rounded-full"
              />
              <div>
                <p className="font-display text-[22px] leading-none tracking-tight">
                  Oryon
                </p>
                <p className="mt-1 text-[10px] uppercase tracking-[0.18em] text-[#6b665c]">
                  {LEGAL.tradeName}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#6b665c]">
                Factura
              </p>
              <p className="mt-1 font-display text-[24px] leading-none">
                {invoiceNumber}
              </p>
              <p className="mt-1 text-[11px] text-[#6b665c]">
                Fecha de emisión: {issueDate}
              </p>
            </div>
          </div>

          <div className="mt-8 grid gap-6 border-t border-[#e4dfd3] pt-6 sm:grid-cols-2">
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#6b665c]">
                Emisor
              </p>
              <p className="mt-2 font-medium">{LEGAL.operator}</p>
              <p className="text-[#4b473f]">{LEGAL.tradeName}</p>
              <p className="text-[#4b473f]">{LEGAL.address}</p>
              <p className="text-[#4b473f]">
                NIF/IVA: {LEGAL.vatId || "—"}
              </p>
              <p className="text-[#4b473f]">{LEGAL.email}</p>
            </div>
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#6b665c]">
                Cliente
              </p>
              <p className="mt-2 font-medium">{user.name ?? user.email}</p>
              <p className="text-[#4b473f]">{user.email}</p>
              <p className="text-[#4b473f]">NIF: —</p>
              <p className="text-[#4b473f]">Dirección: —</p>
            </div>
          </div>

          <table className="mt-8 w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[#e4dfd3] font-mono text-[9px] uppercase tracking-[0.12em] text-[#6b665c]">
                <th className="py-2 pr-3 font-normal">Concepto</th>
                <th className="py-2 pr-3 text-right font-normal">Cantidad</th>
                <th className="py-2 pr-3 text-right font-normal">Base</th>
                <th className="py-2 pr-3 text-right font-normal">IVA</th>
                <th className="py-2 text-right font-normal">Importe</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-[#eeeae1]">
                <td className="py-3 pr-3">
                  <span className="font-medium">
                    {planName} · suscripción mensual
                  </span>
                  <span className="mt-0.5 block text-[10.5px] text-[#6b665c]">
                    Periodo: {period}
                  </span>
                </td>
                <td className="py-3 pr-3 text-right">1</td>
                <td className="py-3 pr-3 text-right">{money(base)}</td>
                <td className="py-3 pr-3 text-right">21 %</td>
                <td className="py-3 text-right font-medium">{money(gross)}</td>
              </tr>
            </tbody>
          </table>

          <div className="mt-5 flex justify-end">
            <dl className="w-full max-w-[260px] space-y-1.5">
              <div className="flex justify-between text-[#4b473f]">
                <dt>Base imponible</dt>
                <dd>{money(base)}</dd>
              </div>
              <div className="flex justify-between text-[#4b473f]">
                <dt>IVA (21 %)</dt>
                <dd>{money(vat)}</dd>
              </div>
              <div className="flex justify-between border-t border-[#e4dfd3] pt-2 font-display text-[17px]">
                <dt>Total</dt>
                <dd>{money(gross)}</dd>
              </div>
              <p className="pt-1 text-right text-[10px] text-[#6b665c]">
                IVA incluido
              </p>
            </dl>
          </div>

          <div className="mt-8 grid gap-4 border-t border-[#e4dfd3] pt-5 sm:grid-cols-2">
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#6b665c]">
                Forma de pago
              </p>
              <p className="mt-2 text-[#4b473f]">
                Tarjeta · procesado por Stripe
              </p>
              <p className="text-[#4b473f]">
                Referencia: {effective.stripeSubscriptionId || "—"}
              </p>
            </div>
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#6b665c]">
                Notas
              </p>
              <p className="mt-2 text-[10.5px] leading-relaxed text-[#4b473f]">
                Suscripción mensual con renovación automática. Puedes
                cancelarla en cualquier momento desde el portal de cliente.
                Factura emitida conforme al régimen especial de IVA incluido.
              </p>
            </div>
          </div>

          <p className="mt-8 border-t border-[#e4dfd3] pt-4 text-center text-[9px] text-[#8a8478]">
            {LEGAL.operator} · {LEGAL.country} · {LEGAL.email}
          </p>
        </article>

        <p className="mt-4 text-center text-[10.5px] text-muted print:hidden">
          <Link href="/cuenta" className="text-accent hover:underline">
            {t("Volver a mi cuenta")}
          </Link>
        </p>
      </main>
    </>
  );
}
