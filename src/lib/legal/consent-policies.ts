/**
 * Texto íntegro de las políticas que se muestran dentro del aviso de cookies.
 *
 * Es un espejo en texto plano de `/legal/cookies` y `/legal/privacidad`, que
 * siguen siendo la versión canónica y vinculante. Si cambian esas páginas,
 * actualiza también este archivo.
 */

export interface ConsentPolicyTableRow {
  name: string;
  purpose: string;
  duration: string;
  type: string;
}

export interface ConsentPolicySection {
  title: string;
  paragraphs?: string[];
  bullets?: string[];
  table?: ConsentPolicyTableRow[];
}

export interface ConsentPolicyDoc {
  title: string;
  intro: string;
  sections: ConsentPolicySection[];
}

export const COOKIE_POLICY: ConsentPolicyDoc = {
  title: "Política de cookies",
  intro:
    "Oryon no usa cookies publicitarias ni analítica de terceros. Solo las necesarias para mantener la sesión, el idioma y el pago.",
  sections: [
    {
      title: "1. Qué usamos",
      table: [
        {
          name: "oryon_session",
          purpose: "Mantener la sesión iniciada y proteger la cuenta.",
          duration: "30 días",
          type: "Esencial",
        },
        {
          name: "oryon_locale",
          purpose: "Recordar el idioma elegido.",
          duration: "1 año",
          type: "Esencial",
        },
        {
          name: "__stripe_mid / __stripe_sid",
          purpose:
            "Prevención de fraude y funcionamiento del pago en el dominio de Stripe.",
          duration: "Según Stripe",
          type: "Tercero esencial",
        },
        {
          name: "Google AdSense (__gads, __gpi, IDE, test_cookie)",
          purpose:
            "Medir y mostrar anuncios, limitar frecuencia y personalizar publicidad. Solo se activan si aceptas anuncios.",
          duration: "De días a 13 meses, según Google",
          type: "Publicidad opcional",
        },
      ],
    },
    {
      title: "2. Almacenamiento local",
      paragraphs: [
        "La app puede guardar en tu navegador el idioma, el borrador del laboratorio y la última posición del dashboard para el modo sin conexión. Ese almacenamiento no se envía a terceros y puedes borrarlo desde los ajustes del navegador.",
      ],
    },
    {
      title: "3. Consentimiento y publicidad",
      paragraphs: [
        "Las cookies esenciales no requieren consentimiento previo porque son necesarias para prestar el servicio que solicitas. Las cookies de Google AdSense son opcionales: el script de AdSense no se carga hasta que pulsas «Aceptar anuncios». Si eliges «Solo esenciales», no se activa publicidad personalizada.",
        "Puedes retirar el consentimiento desde «Preferencias de cookies» en el footer. Al retirarlo, la página se recarga para detener los anuncios ya cargados. También puedes gestionar la personalización en la Configuración de anuncios de Google.",
      ],
    },
    {
      title: "4. Cómo desactivarlas",
      paragraphs: [
        "Puedes bloquear o borrar cookies desde la configuración de tu navegador. Si bloqueas oryon_session, no podrás iniciar sesión. El pago se realiza en el dominio de Stripe, que tiene su propia política de cookies.",
      ],
    },
    {
      title: "5. Más información",
      paragraphs: [
        "Para el tratamiento de datos personales, consulta la política de privacidad que aparece a continuación.",
      ],
    },
  ],
};

export const PRIVACY_POLICY: ConsentPolicyDoc = {
  title: "Política de privacidad",
  intro:
    "Oryon trata los datos mínimos para que la cuenta, el laboratorio, los avisos y los pagos funcionen. Puedes exportar o borrar tu cuenta sin pedir permiso.",
  sections: [
    {
      title: "1. Responsable del tratamiento",
      paragraphs: [
        "Responsable: Hugo Losilla (Oryon, España). Contacto de privacidad: oryon.help@outlook.com.",
      ],
    },
    {
      title: "2. Datos que tratamos",
      bullets: [
        "Cuenta: correo, nombre, hash de contraseña, estado de verificación y sesiones.",
        "Producto: estrategias, versiones, backtests, despliegues, órdenes, diario, monitores, copias de seguridad y ajustes que creas en Oryon.",
        "Integraciones: proveedor, etiqueta, estado y credenciales cifradas de IA, Binance, Bybit, cTrader o Telegram. Los secretos no se muestran en claro.",
        "Pagos: identificador de cliente y suscripción de Stripe, plan, estado, periodo y datos fiscales que Stripe reciba. Oryon no almacena números de tarjeta.",
        "Técnicos: dirección IP, agente de usuario, registros de errores y eventos de seguridad para evitar abuso y diagnosticar fallos.",
        "Fallos de la app de escritorio: si el operador configura un endpoint de Sentry o GlitchTip, Electron puede enviar automáticamente minidumps con versión de la app, sistema operativo, arquitectura, estado del proceso e IP. No incluye estrategias, credenciales ni el contenido de la base. Puedes desactivarlo en Cuenta → App de escritorio.",
        "Avisos: email, destino de Telegram o webhook y suscripciones push que configures.",
      ],
    },
    {
      title: "3. Finalidades y bases legales",
      bullets: [
        "Ejecutar el contrato: crear la cuenta, guardar estrategias, ejecutar backtests y gestionar la suscripción.",
        "Obligaciones legales: facturación, contabilidad, prevención de fraude y atención de reclamaciones.",
        "Interés legítimo: seguridad, límites de uso, mejora del producto y diagnóstico de errores, con un impacto mínimo en tu privacidad.",
        "Consentimiento: avisos opcionales, integraciones externas y cualquier tratamiento que no sea necesario para el servicio. Puedes retirarlo cuando quieras.",
      ],
    },
    {
      title: "4. Proveedores y destinatarios",
      bullets: [
        "Stripe para pagos, facturas, impuestos y portal de suscripción.",
        "Vercel o infraestructura equivalente para alojar la web y ejecutar el servidor.",
        "Proveedor de correo para verificación, recuperación y avisos que actives.",
        "Proveedores de datos de mercado (Binance, Yahoo Finance u otros) para velas y precios.",
        "Telegram solo si conectas esa integración.",
        "Sentry o GlitchTip solo si el operador configura un DSN de observabilidad.",
        "Google AdSense o Google LLC solo si aceptas anuncios. Puede tratar identificadores de cookies, IP, datos del navegador y actividad publicitaria para mostrar y medir anuncios, incluso personalizados. Puedes rechazarlo o retirarlo desde las preferencias de cookies.",
      ],
      paragraphs: [
        "No vendemos datos personales ni los usamos para publicidad de terceros. Algunos proveedores pueden tratar datos fuera del EEE; en ese caso se aplican sus garantías contractuales y las transferencias permitidas por la ley.",
      ],
    },
    {
      title: "5. Conservación",
      bullets: [
        "Los datos de cuenta y producto se conservan mientras la cuenta esté activa. Al borrarla, se eliminan por cascada salvo lo que debamos conservar por obligaciones legales o defensa de reclamaciones.",
        "Las sesiones caducan a los 30 días. Los tokens de verificación y recuperación caducan y se invalidan al usarse.",
        "Las copias de seguridad locales de la app de escritorio se guardan en tu equipo y las controlas tú.",
      ],
    },
    {
      title: "6. Tus derechos",
      paragraphs: [
        "Puedes solicitar acceso, rectificación, supresión, oposición, limitación y portabilidad, y retirar consentimientos. En /cuenta puedes descargar una exportación JSON y borrar la cuenta. Para cualquier otra solicitud, escribe a oryon.help@outlook.com. También puedes reclamar ante la autoridad de protección de datos de tu país.",
      ],
    },
    {
      title: "7. Seguridad",
      paragraphs: [
        "Las contraseñas se guardan con hash scrypt, las sesiones con hash SHA-256, las claves de IA e integraciones cifradas y las mutaciones protegidas contra CSRF. Ningún sistema es infalible: si detectas un incidente, escríbenos de inmediato.",
      ],
    },
    {
      title: "8. Menores, cookies y publicidad",
      paragraphs: [
        "El servicio no está dirigido a menores de 18 años. Usamos cookies esenciales de sesión e idioma. Si aceptas anuncios, Google AdSense puede instalar cookies publicitarias y tratar datos para mostrar y medir anuncios; si no aceptas, el script no se carga. Puedes cambiar o retirar la elección desde «Preferencias de cookies» en el footer. Los detalles están en la política de cookies.",
      ],
    },
    {
      title: "9. Cambios",
      paragraphs: [
        "Podemos actualizar esta política por cambios legales o de producto. Publicaremos la versión y la fecha. Si el cambio es relevante, avisaremos por la cuenta o por correo.",
      ],
    },
  ],
};

export const CONSENT_POLICIES = [COOKIE_POLICY, PRIVACY_POLICY];
