import type { Metadata } from "next";
import { LegalSection, LegalShell } from "@/components/legal/LegalShell";
import { LEGAL } from "@/lib/legal/config";
import { seoMetadata } from "@/lib/seo/metadata";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  return seoMetadata({
    path: "/legal/terminos",
    title: "Términos del servicio",
    description:
      "Condiciones de uso y contratación de Oryon: cuenta, planes, pagos, cancelación, riesgo y responsabilidad.",
    eyebrow: "términos",
  });
}

export default function TermsPage() {
  return (
    <LegalShell
      title="Términos del servicio"
      eyebrow="términos"
      intro="Estas condiciones regulan el uso de Oryon. Al crear una cuenta o contratar un plan, aceptas esta versión. Si no estás de acuerdo, no uses el servicio."
      englishSummary={[
        "Oryon is an analysis, strategy-building and backtesting tool. It is not a broker, does not hold funds and does not provide personalised financial advice.",
        "You must be 18 or older and keep your account, device and broker/AI credentials secure.",
        "The current beta is free and invitation-only. It has no SLA; basic support is provided by email without guaranteed response times.",
        "The software is provided for testing. Backtests are simulations; validate in demo and keep your own backups before trading real money.",
        "You may cancel at any time. For consumers in the EU/EEA/UK, starting the digital service immediately means you acknowledge losing the 14-day withdrawal right where the law allows it.",
        "You retain ownership of your strategies. Publishing in the public library grants only a revocable licence to display that version, and we may remove content that breaches these terms.",
        "The service is governed by Spanish law, without prejudice to mandatory consumer rights in your country.",
      ]}
    >
      <LegalSection title="1. Quién presta el servicio">
        <p>
          El servicio lo presta {LEGAL.operator}, con domicilio en{" "}
          {LEGAL.address} y contacto en {LEGAL.email}
          {LEGAL.vatId ? `, NIF/VAT ${LEGAL.vatId}` : ""}. Oryon es el nombre
          comercial de la herramienta.
        </p>
      </LegalSection>

      <LegalSection title="2. Qué es Oryon y qué no es">
        <ul>
          <li>
            Oryon es una herramienta de análisis, construcción de estrategias,
            backtesting, cartera y ejecución asistida. No es un bróker, no
            custodia fondos y no gestiona tu capital.
          </li>
          <li>
            No es asesoramiento financiero, fiscal o legal personalizado. Las
            decisiones de inversión son tuyas y el rendimiento pasado no
            garantiza resultados futuros.
          </li>
          <li>
            Los backtests son simulaciones. Los costes, el spread, el swap, la
            liquidez y la ejecución real pueden diferir. Prueba siempre en demo
            antes de arriesgar dinero.
          </li>
          <li>
            La ejecución en vivo se apoya en el puente local de MetaTrader 5.
            Oryon no envía órdenes al bróker desde sus servidores.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="3. Cuenta y seguridad">
        <ul>
          <li>
            Debes ser mayor de edad y tener capacidad para contratar. Los datos
            de registro deben ser veraces.
          </li>
          <li>
            Eres responsable de mantener la confidencialidad de tu contraseña,
            de tu equipo y de las claves de bróker o IA que configures.
          </li>
          <li>
            Podemos suspender cuentas que abusen del servicio, intenten acceder
            a datos de terceros, eludan cuotas o incumplan la ley.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="4. Planes, precios e impuestos">
        <ul>
          <li>
            Los planes y límites vigentes se muestran en{" "}
            <a href="/precios" className="text-accent hover:underline">
              /precios
            </a>
            . El plan Gratis no caduca; los planes Pro y Equipo se renuevan
            mensualmente hasta que los canceles.
          </li>
          <li>
            Los precios se muestran en euros. Salvo que se indique otra cosa, se
            entienden con impuestos incluidos para consumidores cuando
            corresponda. Stripe muestra el importe final, impuestos y moneda
            antes de pagar.
          </li>
          <li>
            El precio fundador se aplica a las primeras 100 cuentas de pago y se
            mantiene mientras la suscripción siga activa y sin interrupciones.
            No es un descuento retroactivo ni transferible.
          </li>
          <li>
            El cobro lo procesa Stripe. No almacenamos números de tarjeta. Si
            un pago falla, podemos suspender el plan hasta regularizarlo.
          </li>
          <li>
            Las facturas y el historial de pagos están disponibles en el portal
            de cliente de Stripe.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="5. Cancelación y desistimiento">
        <ul>
          <li>
            Puedes cancelar cuando quieras desde el portal de cliente. La
            cancelación detiene la renovación y mantiene el acceso hasta el
            final del periodo ya pagado, salvo que la ley exija otra cosa.
          </li>
          <li>
            Si contratas como consumidor en la UE/EEE o Reino Unido, con
            carácter general tienes 14 días para desistir. Al solicitar el
            acceso inmediato al servicio digital y marcarlo expresamente,
            pides que empiece antes y reconoces que pierdes ese derecho una vez
            prestado, cuando la ley lo permita.
          </li>
          <li>
            Los reembolsos por cobros duplicados, errores o falta de servicio
            se tramitan según la política de{" "}
            <a href="/legal/reembolsos" className="text-accent hover:underline">
              reembolsos y cancelación
            </a>
            . Tus derechos imperativos como consumidor no quedan limitados.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="6. Uso aceptable">
        <ul>
          <li>
            No puedes usar Oryon para actividades ilícitas, manipulación de
            mercado, fraude, blanqueo o incumplimiento de las normas de tu
            bróker o mercado.
          </li>
          <li>
            No puedes intentar acceder a cuentas ajenas, eludir límites, hacer
            scraping abusivo, revender el servicio sin permiso ni introducir
            malware.
          </li>
          <li>
            Las estrategias, textos e imágenes que subas deben ser tuyos o
            tener derechos para usarlos.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="7. Propiedad intelectual">
        <ul>
          <li>
            El software, la marca, la interfaz y la documentación de Oryon
            pertenecen a su titular. Te damos una licencia limitada, no
            exclusiva y no transferible para usar el servicio mientras tu
            cuenta esté activa.
          </li>
          <li>
            Tus estrategias, datos y exportaciones son tuyos. Nos autorizas a
            tratarlos solo para prestarte el servicio y, si lo pides, para
            publicarlos en la biblioteca o compartirlos mediante un enlace.
          </li>
          <li>
            Al publicar en la biblioteca concedes una licencia no exclusiva y
            revocable para mostrar la versión publicada, sus métricas y tu
            nombre de perfil. No cedemos tu estrategia a terceros ni la
            vendemos.
          </li>
          <li>
            Podemos retirar contenido público que incumpla estos términos,
            infrinja derechos, contenga datos personales de terceros o reciba
            un reporte verosímil. Para reportar contenido, escribe a{" "}
            {LEGAL.email}.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="7 bis. Publicidad">
        <p>
          Las páginas públicas pueden mostrar anuncios de Google AdSense,
          incluidos anuncios personalizados, solo si aceptas las cookies
          publicitarias. La publicidad no condiciona el contenido editorial ni
          los resultados del motor. Si no aceptas, el servicio sigue funcionando
          con cookies esenciales.
        </p>
      </LegalSection>

      <LegalSection title="7 ter. Beta cerrada y soporte">
        <p>
          Durante la beta, Oryon se ofrece gratis y en fase de pruebas. No hay
          SLA ni garantía de disponibilidad continua. El soporte es básico por
          correo: respondemos a dudas y damos prioridad a errores críticos, pero
          sin tiempos de respuesta garantizados. Antes de operar en real, prueba
          en demo y guarda tus propias copias de la base de datos. Al terminar
          la beta, tus datos siguen en tu equipo y puedes exportarlos o borrar
          la cuenta desde la app; no hay un borrado automático.
        </p>
        <p>
          La beta puede aceptar usuarios de otros países, pero no se ofrece donde
          su uso sea ilegal o esté sancionado. Cada usuario debe cumplir las
          normas de su país. Las normas imperativas de consumo y privacidad que
          le protejan siguen siendo aplicables.
        </p>
      </LegalSection>

      <LegalSection title="8. Disponibilidad y cambios">
        <ul>
          <li>
            El servicio se ofrece “tal cual” y puede cambiar, mejorar o
            interrumpirse por mantenimiento. No prometemos disponibilidad
            ininterrumpida ni un SLA, salvo acuerdo escrito para Equipo.
          </li>
          <li>
            Podemos actualizar estos términos por cambios legales, técnicos o
            de producto. Publicaremos la nueva versión y, si el cambio es
            relevante, avisaremos antes de que se aplique.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="9. Responsabilidad">
        <p>
          En la medida permitida por la ley, no respondemos de pérdidas de
          trading, lucro cesante, pérdida de datos causada por tu equipo,
          errores de proveedores externos o decisiones tomadas a partir de un
          backtest. Nada en estos términos excluye la responsabilidad por dolo,
          culpa grave o los derechos que la ley reconoce imperativamente a los
          consumidores.
        </p>
        <p>
          Si detectas un error, escríbenos a {LEGAL.email}. Corregiremos el
          problema o, si no es posible, aplicaremos la política de reembolsos.
        </p>
      </LegalSection>

      <LegalSection title="10. Datos personales">
        <p>
          El tratamiento se describe en la{" "}
          <a href="/legal/privacidad" className="text-accent hover:underline">
            política de privacidad
          </a>
          . Puedes exportar o borrar tu cuenta desde{" "}
          <a href="/cuenta" className="text-accent hover:underline">
            /cuenta
          </a>
          .
        </p>
      </LegalSection>

      <LegalSection title="11. Ley aplicable y conflictos">
        <p>
          Estos términos se rigen por la ley de {LEGAL.jurisdiction}, sin
          perjuicio de las normas imperativas que protejan a los consumidores
          en su país de residencia. Para consumidores de la UE/EEE, la
          plataforma europea de resolución de litigios está en{" "}
          <a
            href="https://ec.europa.eu/consumers/odr"
            target="_blank"
            rel="noreferrer noopener"
            className="text-accent hover:underline"
          >
            ec.europa.eu/consumers/odr
          </a>
          . También puedes reclamar ante la autoridad de consumo de tu país.
        </p>
      </LegalSection>

      <LegalSection title="12. Contacto">
        <p>
          {LEGAL.operator} · {LEGAL.address} ·{" "}
          <a href={`mailto:${LEGAL.email}`} className="text-accent hover:underline">
            {LEGAL.email}
          </a>
          {LEGAL.vatId ? ` · NIF/VAT ${LEGAL.vatId}` : ""}
        </p>
      </LegalSection>
    </LegalShell>
  );
}
