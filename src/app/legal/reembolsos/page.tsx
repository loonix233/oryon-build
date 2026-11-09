import type { Metadata } from "next";
import { LegalSection, LegalShell } from "@/components/legal/LegalShell";
import { LEGAL } from "@/lib/legal/config";
import { seoMetadata } from "@/lib/seo/metadata";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  return seoMetadata({
    path: "/legal/reembolsos",
    title: "Reembolsos y cancelación",
    description:
      "Cómo cancelar una suscripción de Oryon, cómo funciona el derecho de desistimiento y cuándo procede un reembolso.",
    eyebrow: "reembolsos",
  });
}

export default function RefundsPage() {
  return (
    <LegalShell
      title="Reembolsos y cancelación"
      eyebrow="reembolsos"
      intro="Puedes cancelar sin llamadas ni permanencia. Esta página explica qué pasa con el periodo ya pagado y cuándo devolvemos el dinero."
      englishSummary={[
        "You can cancel at any time from the Stripe customer portal. Access continues until the end of the paid period.",
        "EU/EEA/UK consumers generally have 14 days to withdraw. If you request immediate access to the digital service, you acknowledge losing that right once the service has been provided, where the law allows it.",
        "Duplicate charges, technical errors or a prolonged failure to provide the service are refunded. Used periods are generally not refunded, except where mandatory law says otherwise.",
        "To request a refund, email hugo.losilla09@gmail.com with the account email, charge date and reason. Mandatory consumer rights are unaffected.",
      ]}
    >
      <LegalSection title="1. Cancelar la suscripción">
        <ul>
          <li>
            Abre{" "}
            <a href="/precios" className="text-accent hover:underline">
              Precios
            </a>{" "}
            y pulsa «Gestionar suscripción», o entra en el portal de cliente de
            Stripe desde el enlace de tu factura.
          </li>
          <li>
            La cancelación detiene la siguiente renovación. Mantienes el acceso
            hasta el final del periodo ya pagado, salvo que la ley aplicable
            disponga otra cosa.
          </li>
          <li>
            No se cobra ninguna penalización. Puedes volver a contratar cuando
            quieras, aunque el precio fundador solo se conserva si no
            interrumpes la suscripción.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="2. Derecho de desistimiento">
        <p>
          Si contratas como consumidor en la UE/EEE o Reino Unido, con carácter
          general tienes 14 días desde la contratación para desistir sin
          justificar el motivo. Al marcar la casilla de acceso inmediato y
          empezar a usar el servicio digital, solicitas que se preste de
          inmediato y reconoces que pierdes el derecho de desistimiento una vez
          prestado, cuando la ley lo permite.
        </p>
        <p>
          Si la ley de tu país no permite esa renuncia o establece un plazo
          distinto, se aplicará tu norma imperativa. Escríbenos y lo revisamos.
        </p>
      </LegalSection>

      <LegalSection title="3. Cuándo devolvemos el dinero">
        <ul>
          <li>
            <strong>Cobro duplicado o error técnico:</strong> devolución
            íntegra del importe cobrado de más.
          </li>
          <li>
            <strong>Servicio no disponible de forma prolongada</strong> por
            causa nuestra y sin solución razonable: devolución proporcional del
            periodo afectado.
          </li>
          <li>
            <strong>Desistimiento válido:</strong> si no has empezado a usar el
            servicio o tu ley no permite la renuncia, devolución conforme a la
            norma aplicable.
          </li>
          <li>
            <strong>Uso del servicio y periodos ya disfrutados:</strong> con
            carácter general no se reembolsan, salvo que la ley o una promesa
            comercial concreta digan lo contrario.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="4. Cómo pedirlo">
        <p>
          Escríbenos a{" "}
          <a
            href={`mailto:${LEGAL.email}?subject=Reembolso%20Oryon`}
            className="text-accent hover:underline"
          >
            {LEGAL.email}
          </a>{" "}
          con el correo de la cuenta, la fecha del cobro y el motivo. También
          puedes abrir una disputa desde el portal de Stripe. Responderemos en
          un plazo razonable y, si procede, el abono se hará al mismo método de
          pago.
        </p>
        <p>
          Nada en esta política limita los derechos que la ley de consumo de tu
          país te reconoce de forma imperativa.
        </p>
      </LegalSection>

      <LegalSection title="5. Impuestos">
        <p>
          Los reembolsos incluyen los impuestos correspondientes al importe
          devuelto. Stripe emite la nota de crédito o actualiza la factura según
          su configuración fiscal.
        </p>
      </LegalSection>
    </LegalShell>
  );
}
