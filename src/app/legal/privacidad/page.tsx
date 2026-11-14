import type { Metadata } from "next";
import { LegalSection, LegalShell } from "@/components/legal/LegalShell";
import { LEGAL } from "@/lib/legal/config";
import { seoMetadata } from "@/lib/seo/metadata";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  return seoMetadata({
    path: "/legal/privacidad",
    title: "Política de privacidad",
    description:
      "Datos que trata Oryon, finalidades, bases legales, proveedores, conservación y derechos de los usuarios.",
    eyebrow: "privacidad",
  });
}

export default function PrivacyPage() {
  return (
    <LegalShell
      title="Política de privacidad"
      eyebrow="privacidad"
      intro="Oryon trata los datos mínimos para que la cuenta, el laboratorio, los avisos y los pagos funcionen. Puedes exportar o borrar tu cuenta sin pedir permiso."
      englishSummary={[
        `Data controller: Oryon, contact ${LEGAL.email}.`,
        "We process account data, strategies, backtests, deployments, journal entries, integrations, billing identifiers and technical logs to provide the service, secure it and comply with the law.",
        "We do not sell personal data. Providers include Stripe for payments, hosting/infrastructure providers, market-data providers and Google AdSense only if you accept advertising cookies.",
        "If the operator configures Sentry/GlitchTip, the desktop app may send crash minidumps automatically; you can disable this in Account → Desktop app.",
        "You can export your data or delete your account from /cuenta. You also have access, rectification, erasure, objection, restriction and portability rights.",
        "We keep account data while the account is active and delete it on request, except what must be retained by law or for legal claims.",
        "The service is not for under-18s. The binding privacy text is Spanish; this is a courtesy summary.",
      ]}
    >
      <LegalSection title="1. Responsable del tratamiento">
        <p>
          Responsable: {LEGAL.operator || LEGAL.tradeName}
          {LEGAL.address ? `, ${LEGAL.address}` : ""}. Contacto de privacidad:{" "}
          {LEGAL.email}
          {LEGAL.dpoEmail ? ` · DPO: ${LEGAL.dpoEmail}` : ""}.
        </p>
      </LegalSection>

      <LegalSection title="2. Datos que tratamos">
        <ul>
          <li>
            <strong>Cuenta:</strong> correo, nombre, hash de contraseña, estado
            de verificación y sesiones.
          </li>
          <li>
            <strong>Producto:</strong> estrategias, versiones, backtests,
            despliegues, órdenes, diario, monitores, copias de seguridad y
            ajustes que creas en Oryon.
          </li>
          <li>
            <strong>Integraciones:</strong> proveedor, etiqueta, estado y
            credenciales cifradas de IA, Binance, Bybit, cTrader o Telegram. Los
            secretos no se muestran en claro.
          </li>
          <li>
            <strong>Pagos:</strong> identificador de cliente y suscripción de
            Stripe, plan, estado, periodo y datos fiscales que Stripe reciba.
            Oryon no almacena números de tarjeta.
          </li>
          <li>
            <strong>Técnicos:</strong> dirección IP, agente de usuario, registros
            de errores y eventos de seguridad para evitar abuso y diagnosticar
            fallos.
          </li>
          <li>
            <strong>Fallos de la app de escritorio:</strong> si el operador
            configura un endpoint/DSN de Sentry o GlitchTip, Electron puede
            enviar automáticamente minidumps con versión de la app, sistema
            operativo, arquitectura, estado del proceso e IP. No incluye
            estrategias, credenciales ni el contenido de la base. Puedes
            desactivarlo en{" "}
            <a href="/cuenta" className="text-accent hover:underline">
              Cuenta → App de escritorio
            </a>
            .
          </li>
          <li>
            <strong>Avisos:</strong> email, destino de Telegram/webhook y
            suscripciones push que configures.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="3. Finalidades y bases legales">
        <ul>
          <li>
            <strong>Ejecutar el contrato:</strong> crear la cuenta, guardar
            estrategias, ejecutar backtests y gestionar la suscripción.
          </li>
          <li>
            <strong>Obligaciones legales:</strong> facturación, contabilidad,
            prevención de fraude y atención de reclamaciones.
          </li>
          <li>
            <strong>Interés legítimo:</strong> seguridad, límites de uso,
            mejora del producto y diagnóstico de errores, con un impacto mínimo
            en tu privacidad.
          </li>
          <li>
            <strong>Consentimiento:</strong> avisos opcionales, integraciones
            externas y cualquier tratamiento que no sea necesario para el
            servicio. Puedes retirarlo cuando quieras.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="4. Proveedores y destinatarios">
        <ul>
          <li>
            <strong>Stripe</strong> para pagos, facturas, impuestos y portal de
            suscripción.
          </li>
          <li>
            <strong>Vercel</strong> o infraestructura equivalente para alojar la
            web y ejecutar el servidor.
          </li>
          <li>
            <strong>Proveedor de correo</strong> para verificación, recuperación
            y avisos que actives.
          </li>
          <li>
            <strong>Proveedores de datos de mercado</strong> (Binance, Yahoo
            Finance u otros) para velas y precios.
          </li>
          <li>
            <strong>Telegram</strong> solo si conectas esa integración.
          </li>
          <li>
            <strong>Sentry/GlitchTip</strong> solo si el operador configura un
            DSN de observabilidad.
          </li>
          <li>
            <strong>Google AdSense/Google LLC</strong> solo si aceptas anuncios.
            Puede tratar identificadores de cookies, IP, datos del navegador y
            actividad publicitaria para mostrar y medir anuncios, incluso
            personalizados. Puedes rechazarlo o retirarlo desde las
            preferencias de cookies.
          </li>
        </ul>
        <p>
          No vendemos datos personales ni los usamos para publicidad de
          terceros. Algunos proveedores pueden tratar datos fuera del EEE; en
          ese caso se aplican sus garantías contractuales y las transferencias
          permitidas por la ley.
        </p>
      </LegalSection>

      <LegalSection title="5. Conservación">
        <ul>
          <li>
            Los datos de cuenta y producto se conservan mientras la cuenta esté
            activa. Al borrarla, se eliminan por cascada salvo lo que debamos
            conservar por obligaciones legales o defensa de reclamaciones.
          </li>
          <li>
            Las sesiones caducan a los 30 días. Los tokens de verificación y
            recuperación caducan y se invalidan al usarse.
          </li>
          <li>
            Las copias de seguridad locales de la app de escritorio se guardan
            en tu equipo y las controlas tú.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="6. Tus derechos">
        <p>
          Puedes solicitar acceso, rectificación, supresión, oposición,
          limitación y portabilidad, y retirar consentimientos. En{" "}
          <a href="/cuenta" className="text-accent hover:underline">
            /cuenta
          </a>{" "}
          puedes descargar una exportación JSON y borrar la cuenta. Para
          cualquier otra solicitud, escribe a {LEGAL.email}. También puedes
          reclamar ante la autoridad de protección de datos de tu país.
        </p>
      </LegalSection>

      <LegalSection title="7. Seguridad">
        <p>
          Las contraseñas se guardan con hash scrypt, las sesiones con hash
          SHA-256, las claves de IA e integraciones cifradas y las mutaciones
          protegidas contra CSRF. Ningún sistema es infalible: si detectas un
          incidente, escríbenos de inmediato.
        </p>
      </LegalSection>

      <LegalSection title="8. Menores, cookies y publicidad">
        <p>
          El servicio no está dirigido a menores de 18 años. Usamos cookies
          esenciales de sesión e idioma. Si aceptas anuncios, Google AdSense
          puede instalar cookies publicitarias y tratar datos para mostrar y
          medir anuncios; si no aceptas, el script no se carga. Puedes cambiar o
          retirar la elección desde «Preferencias de cookies» en el footer. Los
          detalles están en la{" "}
          <a href="/legal/cookies" className="text-accent hover:underline">
            política de cookies
          </a>
          .
        </p>
      </LegalSection>

      <LegalSection title="9. Cambios">
        <p>
          Podemos actualizar esta política por cambios legales o de producto.
          Publicaremos la versión y la fecha. Si el cambio es relevante,
          avisaremos por la cuenta o por correo.
        </p>
      </LegalSection>
    </LegalShell>
  );
}
