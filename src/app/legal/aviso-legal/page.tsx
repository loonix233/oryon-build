import type { Metadata } from "next";
import { LegalSection, LegalShell } from "@/components/legal/LegalShell";
import { LEGAL } from "@/lib/legal/config";
import { seoMetadata } from "@/lib/seo/metadata";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  return seoMetadata({
    path: "/legal/aviso-legal",
    title: "Aviso legal",
    description:
      "Datos del titular de Oryon, contacto, hosting, propiedad intelectual y resolución de conflictos.",
    eyebrow: "aviso legal",
  });
}

export default function LegalNoticePage() {
  return (
    <LegalShell
      title="Aviso legal"
      eyebrow="aviso legal"
      intro="Información de identificación del prestador del servicio y reglas básicas de responsabilidad y propiedad intelectual."
      englishSummary={[
        `Service provider: Oryon, Spain. Contact: ${LEGAL.email}.`,
        "Oryon is an analysis and backtesting tool. It is not a broker, does not hold funds and does not provide personalised financial advice.",
        "The website and desktop app are hosted/run with the infrastructure described in the Spanish notice; payments are processed by Stripe.",
        "Oryon's code, brand, interface and documentation are protected by intellectual-property rights. You may not redistribute them without permission.",
        `Claims should be sent first to ${LEGAL.email}. EU/EEA consumers may use the European ODR platform and their local consumer authority.`,
        "The binding legal notice is in Spanish; this is a courtesy summary.",
      ]}
    >
      <LegalSection title="1. Titular">
        <ul>
          {LEGAL.operator && (
            <li>
              <strong>Denominación:</strong> {LEGAL.operator}
            </li>
          )}
          <li>
            <strong>Nombre comercial:</strong> {LEGAL.tradeName}
          </li>
          {LEGAL.address ? (
            <li>
              <strong>Domicilio:</strong> {LEGAL.address}, {LEGAL.country}
            </li>
          ) : (
            <li>
              <strong>País:</strong> {LEGAL.country}
            </li>
          )}
          <li>
            <strong>Correo:</strong>{" "}
            <a href={`mailto:${LEGAL.email}`} className="text-accent hover:underline">
              {LEGAL.email}
            </a>
          </li>
          {LEGAL.vatId && (
            <li>
              <strong>NIF/VAT:</strong> {LEGAL.vatId}
            </li>
          )}
          {LEGAL.registry && (
            <li>
              <strong>Registro:</strong> {LEGAL.registry}
            </li>
          )}
          {LEGAL.dpoEmail && (
            <li>
              <strong>Delegado de protección de datos:</strong> {LEGAL.dpoEmail}
            </li>
          )}
        </ul>
      </LegalSection>

      <LegalSection title="2. Objeto">
        <p>
          Este sitio ofrece una herramienta de análisis y backtesting de
          estrategias, con ejecución asistida mediante un puente local. No es un
          bróker, no custodia fondos y no presta asesoramiento financiero
          personalizado. El uso del servicio implica aceptar los{" "}
          <a href="/legal/terminos" className="text-accent hover:underline">
            términos
          </a>{" "}
          y la{" "}
          <a href="/legal/privacidad" className="text-accent hover:underline">
            política de privacidad
          </a>
          .
        </p>
      </LegalSection>

      <LegalSection title="3. Hosting y tecnología">
        <p>
          La web se aloja en {LEGAL.hosting}. La app de escritorio se ejecuta en
          el equipo del usuario y guarda su base SQLite en la carpeta de datos
          local. Los pagos se procesan con Stripe.
        </p>
      </LegalSection>

      <LegalSection title="4. Propiedad intelectual">
        <p>
          El código, la marca, los textos, la interfaz y los materiales de Oryon
          están protegidos por derechos de propiedad intelectual. No se permite
          copiarlos, redistribuirlos ni crear un servicio derivado sin
          autorización, salvo los derechos que la ley reconozca.
        </p>
      </LegalSection>

      <LegalSection title="5. Responsabilidad">
        <p>
          La información y los resultados son orientativos. No garantizamos
          rentabilidad ni disponibilidad continua. En la medida permitida por la
          ley, no respondemos de decisiones de inversión, pérdidas de mercado o
          daños indirectos. Los derechos imperativos de consumidores y la
          responsabilidad por dolo o culpa grave no quedan excluidos.
        </p>
      </LegalSection>

      <LegalSection title="6. Enlaces externos">
        <p>
          Los enlaces a brókers, proveedores de datos, Stripe, MQL5 o Telegram
          llevan a servicios de terceros con sus propias condiciones. No
          controlamos su contenido ni su disponibilidad.
        </p>
      </LegalSection>

      <LegalSection title="7. Resolución de conflictos">
        <p>
          Para cualquier reclamación, escribe primero a {LEGAL.email}. Los
          consumidores de la UE/EEE pueden usar la plataforma europea de
          resolución de litigios:{" "}
          <a
            href="https://ec.europa.eu/consumers/odr"
            target="_blank"
            rel="noreferrer noopener"
            className="text-accent hover:underline"
          >
            ec.europa.eu/consumers/odr
          </a>
          . También pueden acudir a la autoridad de consumo de su país. La ley
          aplicable es la de {LEGAL.jurisdiction}, sin perjuicio de las normas
          imperativas de protección al consumidor.
        </p>
      </LegalSection>

      <LegalSection title="8. Fecha">
        <p>
          Última actualización: {LEGAL.updatedAt}. Versión {LEGAL.version}.
        </p>
      </LegalSection>
    </LegalShell>
  );
}
