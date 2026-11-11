import type { Locale } from "@/lib/i18n/config";

/**
 * Texto íntegro de las políticas que se muestran dentro del aviso de cookies.
 *
 * El español es la versión vinculante; el resto son traducciones de cortesía y
 * el propio aviso lo indica. Las páginas `/legal/cookies` y `/legal/privacidad`
 * siguen siendo la referencia canónica: si cambian, actualiza también este
 * archivo.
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

const ES: ConsentPolicyDoc[] = [
  {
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
  },
  {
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
  },
];

const EN: ConsentPolicyDoc[] = [
  {
    title: "Cookie policy",
    intro:
      "Oryon does not use advertising cookies or third-party analytics. Only the ones needed to keep the session, the language and payment working.",
    sections: [
      {
        title: "1. What we use",
        table: [
          {
            name: "oryon_session",
            purpose: "Keep you signed in and protect the account.",
            duration: "30 days",
            type: "Essential",
          },
          {
            name: "oryon_locale",
            purpose: "Remember the language you chose.",
            duration: "1 year",
            type: "Essential",
          },
          {
            name: "__stripe_mid / __stripe_sid",
            purpose:
              "Fraud prevention and payment operation on Stripe's domain.",
            duration: "Set by Stripe",
            type: "Essential third party",
          },
          {
            name: "Google AdSense (__gads, __gpi, IDE, test_cookie)",
            purpose:
              "Measure and show ads, limit frequency and personalise advertising. They only load if you accept ads.",
            duration: "From days to 13 months, per Google",
            type: "Optional advertising",
          },
        ],
      },
      {
        title: "2. Local storage",
        paragraphs: [
          "The app may store your language, the lab draft and the last dashboard position in your browser for offline mode. That storage is not sent to third parties and you can clear it from your browser settings.",
        ],
      },
      {
        title: "3. Consent and advertising",
        paragraphs: [
          "Essential cookies do not require prior consent because they are necessary to provide the service you request. Google AdSense cookies are optional: the AdSense script does not load until you press “Accept ads”. If you choose “Essentials only”, no personalised advertising is activated.",
          "You can withdraw consent from “Cookie preferences” in the footer. When you withdraw it, the page reloads to stop ads that are already loaded. You can also manage personalisation in Google Ads Settings.",
        ],
      },
      {
        title: "4. How to disable them",
        paragraphs: [
          "You can block or delete cookies in your browser settings. If you block oryon_session you will not be able to sign in. Payment takes place on Stripe's domain, which has its own cookie policy.",
        ],
      },
      {
        title: "5. More information",
        paragraphs: [
          "For the processing of personal data, see the privacy policy below.",
        ],
      },
    ],
  },
  {
    title: "Privacy policy",
    intro:
      "Oryon processes the minimum data needed for the account, the lab, alerts and payments to work. You can export or delete your account without asking permission.",
    sections: [
      {
        title: "1. Data controller",
        paragraphs: [
          "Controller: Hugo Losilla (Oryon, Spain). Privacy contact: oryon.help@outlook.com.",
        ],
      },
      {
        title: "2. Data we process",
        bullets: [
          "Account: email, name, password hash, verification status and sessions.",
          "Product: strategies, versions, backtests, deployments, orders, journal, monitors, backups and settings you create in Oryon.",
          "Integrations: provider, label, status and encrypted credentials for AI, Binance, Bybit, cTrader or Telegram. Secrets are never shown in clear text.",
          "Payments: Stripe customer and subscription identifiers, plan, status, period and tax data Stripe receives. Oryon does not store card numbers.",
          "Technical: IP address, user agent, error logs and security events to prevent abuse and diagnose failures.",
          "Desktop app crashes: if the operator configures a Sentry or GlitchTip endpoint, Electron may automatically send minidumps with app version, operating system, architecture, process state and IP. It does not include strategies, credentials or database contents. You can disable it in Account → Desktop app.",
          "Alerts: email, Telegram or webhook destination and push subscriptions you configure.",
        ],
      },
      {
        title: "3. Purposes and legal bases",
        bullets: [
          "Perform the contract: create the account, store strategies, run backtests and manage the subscription.",
          "Legal obligations: billing, accounting, fraud prevention and handling claims.",
          "Legitimate interest: security, usage limits, product improvement and error diagnosis, with minimal impact on your privacy.",
          "Consent: optional alerts, external integrations and any processing that is not necessary for the service. You can withdraw it at any time.",
        ],
      },
      {
        title: "4. Providers and recipients",
        bullets: [
          "Stripe for payments, invoices, taxes and the subscription portal.",
          "Vercel or equivalent infrastructure to host the website and run the server.",
          "Email provider for verification, recovery and alerts you enable.",
          "Market data providers (Binance, Yahoo Finance or others) for candles and prices.",
          "Telegram only if you connect that integration.",
          "Sentry or GlitchTip only if the operator configures an observability DSN.",
          "Google AdSense or Google LLC only if you accept ads. It may process cookie identifiers, IP, browser data and advertising activity to show and measure ads, including personalised ones. You can reject or withdraw it from the cookie preferences.",
        ],
        paragraphs: [
          "We do not sell personal data or use it for third-party advertising. Some providers may process data outside the EEA; in that case their contractual safeguards and legally permitted transfers apply.",
        ],
      },
      {
        title: "5. Retention",
        bullets: [
          "Account and product data are kept while the account is active. When you delete it, data is removed in cascade except what we must keep for legal obligations or defence of claims.",
          "Sessions expire after 30 days. Verification and recovery tokens expire and are invalidated when used.",
          "Local backups of the desktop app are stored on your machine and you control them.",
        ],
      },
      {
        title: "6. Your rights",
        paragraphs: [
          "You can request access, rectification, erasure, objection, restriction and portability, and withdraw consents. In /cuenta you can download a JSON export and delete the account. For any other request, write to oryon.help@outlook.com. You can also complain to the data protection authority in your country.",
        ],
      },
      {
        title: "7. Security",
        paragraphs: [
          "Passwords are stored with scrypt hashing, sessions with SHA-256 hashing, AI and integration keys encrypted, and mutations protected against CSRF. No system is infallible: if you detect an incident, write to us immediately.",
        ],
      },
      {
        title: "8. Minors, cookies and advertising",
        paragraphs: [
          "The service is not aimed at people under 18. We use essential session and language cookies. If you accept ads, Google AdSense may set advertising cookies and process data to show and measure ads; if you do not accept, the script does not load. You can change or withdraw your choice from “Cookie preferences” in the footer. Details are in the cookie policy.",
        ],
      },
      {
        title: "9. Changes",
        paragraphs: [
          "We may update this policy due to legal or product changes. We will publish the version and date. If the change is relevant, we will notify you through the account or by email.",
        ],
      },
    ],
  },
];

const PT: ConsentPolicyDoc[] = [
  {
    title: "Política de cookies",
    intro:
      "O Oryon não usa cookies publicitários nem analítica de terceiros. Apenas os necessários para manter a sessão, o idioma e o pagamento.",
    sections: [
      {
        title: "1. O que usamos",
        table: [
          {
            name: "oryon_session",
            purpose: "Manter a sessão iniciada e proteger a conta.",
            duration: "30 dias",
            type: "Essencial",
          },
          {
            name: "oryon_locale",
            purpose: "Recordar o idioma escolhido.",
            duration: "1 ano",
            type: "Essencial",
          },
          {
            name: "__stripe_mid / __stripe_sid",
            purpose:
              "Prevenção de fraude e funcionamento do pagamento no domínio da Stripe.",
            duration: "Segundo a Stripe",
            type: "Terceiro essencial",
          },
          {
            name: "Google AdSense (__gads, __gpi, IDE, test_cookie)",
            purpose:
              "Medir e mostrar anúncios, limitar a frequência e personalizar publicidade. Só são ativados se aceitares anúncios.",
            duration: "De dias a 13 meses, segundo a Google",
            type: "Publicidade opcional",
          },
        ],
      },
      {
        title: "2. Armazenamento local",
        paragraphs: [
          "A app pode guardar no teu navegador o idioma, o rascunho do laboratório e a última posição do dashboard para o modo sem ligação. Esse armazenamento não é enviado a terceiros e podes apagá-lo nas definições do navegador.",
        ],
      },
      {
        title: "3. Consentimento e publicidade",
        paragraphs: [
          "Os cookies essenciais não exigem consentimento prévio porque são necessários para prestar o serviço que solicitas. Os cookies do Google AdSense são opcionais: o script do AdSense não é carregado até pressionares «Aceitar anúncios». Se escolheres «Apenas essenciais», não é ativada publicidade personalizada.",
          "Podes retirar o consentimento em «Preferências de cookies» no footer. Ao retirá-lo, a página recarrega para parar os anúncios já carregados. Também podes gerir a personalização nas Definições de anúncios da Google.",
        ],
      },
      {
        title: "4. Como desativá-los",
        paragraphs: [
          "Podes bloquear ou apagar cookies nas definições do teu navegador. Se bloqueares oryon_session, não poderás iniciar sessão. O pagamento é feito no domínio da Stripe, que tem a sua própria política de cookies.",
        ],
      },
      {
        title: "5. Mais informação",
        paragraphs: [
          "Para o tratamento de dados pessoais, consulta a política de privacidade que aparece a seguir.",
        ],
      },
    ],
  },
  {
    title: "Política de privacidade",
    intro:
      "O Oryon trata os dados mínimos para que a conta, o laboratório, os avisos e os pagamentos funcionem. Podes exportar ou apagar a tua conta sem pedir permissão.",
    sections: [
      {
        title: "1. Responsável do tratamento",
        paragraphs: [
          "Responsável: Hugo Losilla (Oryon, Espanha). Contacto de privacidade: oryon.help@outlook.com.",
        ],
      },
      {
        title: "2. Dados que tratamos",
        bullets: [
          "Conta: email, nome, hash da palavra-passe, estado de verificação e sessões.",
          "Produto: estratégias, versões, backtests, implementações, ordens, diário, monitores, cópias de segurança e definições que crias no Oryon.",
          "Integrações: fornecedor, etiqueta, estado e credenciais cifradas de IA, Binance, Bybit, cTrader ou Telegram. Os segredos não são mostrados em claro.",
          "Pagamentos: identificador de cliente e subscrição da Stripe, plano, estado, período e dados fiscais que a Stripe receba. O Oryon não armazena números de cartão.",
          "Técnicos: endereço IP, agente de utilizador, registos de erros e eventos de segurança para evitar abusos e diagnosticar falhas.",
          "Falhas da app de ambiente de trabalho: se o operador configurar um endpoint da Sentry ou GlitchTip, o Electron pode enviar automaticamente minidumps com versão da app, sistema operativo, arquitetura, estado do processo e IP. Não inclui estratégias, credenciais nem o conteúdo da base. Podes desativá-lo em Conta → App de ambiente de trabalho.",
          "Avisos: email, destino de Telegram ou webhook e subscrições push que configurares.",
        ],
      },
      {
        title: "3. Finalidades e bases legais",
        bullets: [
          "Executar o contrato: criar a conta, guardar estratégias, executar backtests e gerir a subscrição.",
          "Obrigações legais: faturação, contabilidade, prevenção de fraude e tratamento de reclamações.",
          "Interesse legítimo: segurança, limites de uso, melhoria do produto e diagnóstico de erros, com um impacto mínimo na tua privacidade.",
          "Consentimento: avisos opcionais, integrações externas e qualquer tratamento que não seja necessário para o serviço. Podes retirá-lo quando quiseres.",
        ],
      },
      {
        title: "4. Fornecedores e destinatários",
        bullets: [
          "Stripe para pagamentos, faturas, impostos e portal de subscrição.",
          "Vercel ou infraestrutura equivalente para alojar o site e executar o servidor.",
          "Fornecedor de email para verificação, recuperação e avisos que ativares.",
          "Fornecedores de dados de mercado (Binance, Yahoo Finance ou outros) para velas e preços.",
          "Telegram apenas se ligares essa integração.",
          "Sentry ou GlitchTip apenas se o operador configurar um DSN de observabilidade.",
          "Google AdSense ou Google LLC apenas se aceitares anúncios. Pode tratar identificadores de cookies, IP, dados do navegador e atividade publicitária para mostrar e medir anúncios, incluindo personalizados. Podes recusá-lo ou retirá-lo nas preferências de cookies.",
        ],
        paragraphs: [
          "Não vendemos dados pessoais nem os usamos para publicidade de terceiros. Alguns fornecedores podem tratar dados fora do EEE; nesse caso aplicam-se as suas garantias contratuais e as transferências permitidas por lei.",
        ],
      },
      {
        title: "5. Conservação",
        bullets: [
          "Os dados de conta e produto são conservados enquanto a conta estiver ativa. Ao apagá-la, são eliminados em cascata exceto o que devamos conservar por obrigações legais ou defesa de reclamações.",
          "As sessões caducam aos 30 dias. Os tokens de verificação e recuperação caducam e são invalidados ao serem usados.",
          "As cópias de segurança locais da app de ambiente de trabalho ficam no teu equipamento e são controladas por ti.",
        ],
      },
      {
        title: "6. Os teus direitos",
        paragraphs: [
          "Podes solicitar acesso, retificação, apagamento, oposição, limitação e portabilidade, e retirar consentimentos. Em /cuenta podes descarregar uma exportação JSON e apagar a conta. Para qualquer outro pedido, escreve para oryon.help@outlook.com. Também podes reclamar junto da autoridade de proteção de dados do teu país.",
        ],
      },
      {
        title: "7. Segurança",
        paragraphs: [
          "As palavras-passe são guardadas com hash scrypt, as sessões com hash SHA-256, as chaves de IA e integrações cifradas e as mutações protegidas contra CSRF. Nenhum sistema é infalível: se detetares um incidente, escreve-nos imediatamente.",
        ],
      },
      {
        title: "8. Menores, cookies e publicidade",
        paragraphs: [
          "O serviço não se dirige a menores de 18 anos. Usamos cookies essenciais de sessão e idioma. Se aceitares anúncios, o Google AdSense pode instalar cookies publicitários e tratar dados para mostrar e medir anúncios; se não aceitares, o script não é carregado. Podes mudar ou retirar a escolha em «Preferências de cookies» no footer. Os detalhes estão na política de cookies.",
        ],
      },
      {
        title: "9. Alterações",
        paragraphs: [
          "Podemos atualizar esta política por alterações legais ou de produto. Publicaremos a versão e a data. Se a alteração for relevante, avisaremos pela conta ou por email.",
        ],
      },
    ],
  },
];

const FR: ConsentPolicyDoc[] = [
  {
    title: "Politique de cookies",
    intro:
      "Oryon n'utilise pas de cookies publicitaires ni d'analytique de tiers. Uniquement ceux nécessaires au maintien de la session, de la langue et du paiement.",
    sections: [
      {
        title: "1. Ce que nous utilisons",
        table: [
          {
            name: "oryon_session",
            purpose: "Maintenir la session ouverte et protéger le compte.",
            duration: "30 jours",
            type: "Essentiel",
          },
          {
            name: "oryon_locale",
            purpose: "Mémoriser la langue choisie.",
            duration: "1 an",
            type: "Essentiel",
          },
          {
            name: "__stripe_mid / __stripe_sid",
            purpose:
              "Prévention de la fraude et fonctionnement du paiement sur le domaine de Stripe.",
            duration: "Selon Stripe",
            type: "Tiers essentiel",
          },
          {
            name: "Google AdSense (__gads, __gpi, IDE, test_cookie)",
            purpose:
              "Mesurer et afficher des annonces, limiter la fréquence et personnaliser la publicité. Ils ne s'activent que si tu acceptes les annonces.",
            duration: "De quelques jours à 13 mois, selon Google",
            type: "Publicité optionnelle",
          },
        ],
      },
      {
        title: "2. Stockage local",
        paragraphs: [
          "L'app peut enregistrer dans ton navigateur la langue, le brouillon du laboratoire et la dernière position du tableau de bord pour le mode hors ligne. Ce stockage n'est pas envoyé à des tiers et tu peux l'effacer depuis les réglages du navigateur.",
        ],
      },
      {
        title: "3. Consentement et publicité",
        paragraphs: [
          "Les cookies essentiels ne nécessitent pas de consentement préalable car ils sont nécessaires au service que tu demandes. Les cookies Google AdSense sont facultatifs : le script AdSense ne se charge pas tant que tu n'as pas cliqué sur « Accepter les annonces ». Si tu choisis « Essentiels uniquement », aucune publicité personnalisée n'est activée.",
          "Tu peux retirer ton consentement depuis « Préférences de cookies » dans le pied de page. Lors du retrait, la page se recharge pour arrêter les annonces déjà chargées. Tu peux aussi gérer la personnalisation dans les Paramètres des annonces Google.",
        ],
      },
      {
        title: "4. Comment les désactiver",
        paragraphs: [
          "Tu peux bloquer ou supprimer les cookies depuis les réglages de ton navigateur. Si tu bloques oryon_session, tu ne pourras pas te connecter. Le paiement se fait sur le domaine de Stripe, qui a sa propre politique de cookies.",
        ],
      },
      {
        title: "5. Plus d'informations",
        paragraphs: [
          "Pour le traitement des données personnelles, consulte la politique de confidentialité ci-dessous.",
        ],
      },
    ],
  },
  {
    title: "Politique de confidentialité",
    intro:
      "Oryon traite le minimum de données nécessaire au fonctionnement du compte, du laboratoire, des alertes et des paiements. Tu peux exporter ou supprimer ton compte sans demander la permission.",
    sections: [
      {
        title: "1. Responsable du traitement",
        paragraphs: [
          "Responsable : Hugo Losilla (Oryon, Espagne). Contact confidentialité : oryon.help@outlook.com.",
        ],
      },
      {
        title: "2. Données traitées",
        bullets: [
          "Compte : e-mail, nom, hachage du mot de passe, état de vérification et sessions.",
          "Produit : stratégies, versions, backtests, déploiements, ordres, journal, moniteurs, sauvegardes et réglages que tu crées dans Oryon.",
          "Intégrations : fournisseur, libellé, état et identifiants chiffrés d'IA, Binance, Bybit, cTrader ou Telegram. Les secrets ne sont jamais affichés en clair.",
          "Paiements : identifiants client et abonnement Stripe, offre, état, période et données fiscales reçues par Stripe. Oryon ne stocke pas les numéros de carte.",
          "Techniques : adresse IP, agent utilisateur, journaux d'erreurs et événements de sécurité pour prévenir les abus et diagnostiquer les pannes.",
          "Plantages de l'app de bureau : si l'opérateur configure un point de terminaison Sentry ou GlitchTip, Electron peut envoyer automatiquement des minidumps avec la version de l'app, le système, l'architecture, l'état du processus et l'IP. Ils n'incluent ni stratégies, ni identifiants, ni le contenu de la base. Tu peux le désactiver dans Compte → App de bureau.",
          "Alertes : e-mail, destination Telegram ou webhook et abonnements push que tu configures.",
        ],
      },
      {
        title: "3. Finalités et bases légales",
        bullets: [
          "Exécuter le contrat : créer le compte, enregistrer les stratégies, exécuter les backtests et gérer l'abonnement.",
          "Obligations légales : facturation, comptabilité, prévention de la fraude et traitement des réclamations.",
          "Intérêt légitime : sécurité, limites d'usage, amélioration du produit et diagnostic des erreurs, avec un impact minimal sur ta vie privée.",
          "Consentement : alertes facultatives, intégrations externes et tout traitement non nécessaire au service. Tu peux le retirer à tout moment.",
        ],
      },
      {
        title: "4. Prestataires et destinataires",
        bullets: [
          "Stripe pour les paiements, factures, taxes et le portail d'abonnement.",
          "Vercel ou une infrastructure équivalente pour héberger le site et exécuter le serveur.",
          "Fournisseur d'e-mail pour la vérification, la récupération et les alertes que tu actives.",
          "Fournisseurs de données de marché (Binance, Yahoo Finance ou autres) pour les bougies et les prix.",
          "Telegram uniquement si tu connectes cette intégration.",
          "Sentry ou GlitchTip uniquement si l'opérateur configure un DSN d'observabilité.",
          "Google AdSense ou Google LLC uniquement si tu acceptes les annonces. Il peut traiter des identifiants de cookies, l'IP, des données du navigateur et l'activité publicitaire pour afficher et mesurer des annonces, y compris personnalisées. Tu peux le refuser ou le retirer depuis les préférences de cookies.",
        ],
        paragraphs: [
          "Nous ne vendons pas de données personnelles et ne les utilisons pas pour la publicité de tiers. Certains prestataires peuvent traiter des données hors de l'EEE ; dans ce cas, leurs garanties contractuelles et les transferts autorisés par la loi s'appliquent.",
        ],
      },
      {
        title: "5. Conservation",
        bullets: [
          "Les données de compte et de produit sont conservées tant que le compte est actif. À sa suppression, elles sont effacées en cascade, sauf ce que nous devons conserver pour des obligations légales ou la défense de réclamations.",
          "Les sessions expirent au bout de 30 jours. Les jetons de vérification et de récupération expirent et sont invalidés après usage.",
          "Les sauvegardes locales de l'app de bureau restent sur ta machine et tu les contrôles.",
        ],
      },
      {
        title: "6. Tes droits",
        paragraphs: [
          "Tu peux demander l'accès, la rectification, l'effacement, l'opposition, la limitation et la portabilité, et retirer tes consentements. Dans /cuenta, tu peux télécharger un export JSON et supprimer le compte. Pour toute autre demande, écris à oryon.help@outlook.com. Tu peux aussi saisir l'autorité de protection des données de ton pays.",
        ],
      },
      {
        title: "7. Sécurité",
        paragraphs: [
          "Les mots de passe sont stockés avec un hachage scrypt, les sessions avec un hachage SHA-256, les clés d'IA et d'intégration chiffrées et les mutations protégées contre le CSRF. Aucun système n'est infaillible : si tu détectes un incident, écris-nous immédiatement.",
        ],
      },
      {
        title: "8. Mineurs, cookies et publicité",
        paragraphs: [
          "Le service ne s'adresse pas aux moins de 18 ans. Nous utilisons des cookies essentiels de session et de langue. Si tu acceptes les annonces, Google AdSense peut installer des cookies publicitaires et traiter des données pour afficher et mesurer des annonces ; si tu refuses, le script ne se charge pas. Tu peux modifier ou retirer ton choix depuis « Préférences de cookies » dans le pied de page. Les détails figurent dans la politique de cookies.",
        ],
      },
      {
        title: "9. Modifications",
        paragraphs: [
          "Nous pouvons mettre à jour cette politique en cas de changement légal ou produit. Nous publierons la version et la date. Si le changement est important, nous te préviendrons via le compte ou par e-mail.",
        ],
      },
    ],
  },
];

const DE: ConsentPolicyDoc[] = [
  {
    title: "Cookie-Richtlinie",
    intro:
      "Oryon verwendet keine Werbe-Cookies und keine Analyse-Tools von Drittanbietern. Nur die für Sitzung, Sprache und Zahlung nötigen.",
    sections: [
      {
        title: "1. Was wir verwenden",
        table: [
          {
            name: "oryon_session",
            purpose: "Angemeldet bleiben und das Konto schützen.",
            duration: "30 Tage",
            type: "Notwendig",
          },
          {
            name: "oryon_locale",
            purpose: "Die gewählte Sprache merken.",
            duration: "1 Jahr",
            type: "Notwendig",
          },
          {
            name: "__stripe_mid / __stripe_sid",
            purpose:
              "Betrugsprävention und Zahlungsabwicklung auf der Stripe-Domain.",
            duration: "Laut Stripe",
            type: "Notwendiger Drittanbieter",
          },
          {
            name: "Google AdSense (__gads, __gpi, IDE, test_cookie)",
            purpose:
              "Anzeigen messen und ausliefern, Häufigkeit begrenzen und Werbung personalisieren. Sie werden nur aktiv, wenn du Werbung akzeptierst.",
            duration: "Von Tagen bis 13 Monate, laut Google",
            type: "Optionale Werbung",
          },
        ],
      },
      {
        title: "2. Lokaler Speicher",
        paragraphs: [
          "Die App kann Sprache, Labor-Entwurf und die letzte Dashboard-Position für den Offline-Modus im Browser speichern. Dieser Speicher wird nicht an Dritte gesendet und kann in den Browsereinstellungen gelöscht werden.",
        ],
      },
      {
        title: "3. Einwilligung und Werbung",
        paragraphs: [
          "Notwendige Cookies brauchen keine vorherige Einwilligung, da sie für den von dir angeforderten Dienst erforderlich sind. Google-AdSense-Cookies sind optional: Das AdSense-Skript wird erst geladen, wenn du „Werbung akzeptieren“ drückst. Wählst du „Nur notwendige“, wird keine personalisierte Werbung aktiviert.",
          "Du kannst die Einwilligung unter „Cookie-Einstellungen“ in der Fußzeile widerrufen. Dabei lädt die Seite neu, um bereits geladene Anzeigen zu stoppen. Die Personalisierung kannst du auch in den Google-Anzeigeneinstellungen verwalten.",
        ],
      },
      {
        title: "4. Wie du sie deaktivierst",
        paragraphs: [
          "Du kannst Cookies in den Browsereinstellungen blockieren oder löschen. Wenn du oryon_session blockierst, kannst du dich nicht anmelden. Die Zahlung erfolgt auf der Stripe-Domain, die ihre eigene Cookie-Richtlinie hat.",
        ],
      },
      {
        title: "5. Weitere Informationen",
        paragraphs: [
          "Zur Verarbeitung personenbezogener Daten siehe die Datenschutzerklärung unten.",
        ],
      },
    ],
  },
  {
    title: "Datenschutzerklärung",
    intro:
      "Oryon verarbeitet nur die Daten, die für Konto, Labor, Hinweise und Zahlungen nötig sind. Du kannst dein Konto ohne Nachfrage exportieren oder löschen.",
    sections: [
      {
        title: "1. Verantwortlicher",
        paragraphs: [
          "Verantwortlich: Hugo Losilla (Oryon, Spanien). Datenschutzkontakt: oryon.help@outlook.com.",
        ],
      },
      {
        title: "2. Welche Daten wir verarbeiten",
        bullets: [
          "Konto: E-Mail, Name, Passwort-Hash, Verifizierungsstatus und Sitzungen.",
          "Produkt: Strategien, Versionen, Backtests, Deployments, Orders, Journal, Monitore, Backups und Einstellungen, die du in Oryon erstellst.",
          "Integrationen: Anbieter, Bezeichnung, Status und verschlüsselte Zugangsdaten für KI, Binance, Bybit, cTrader oder Telegram. Geheimnisse werden nie im Klartext angezeigt.",
          "Zahlungen: Stripe-Kunden- und Abonnement-IDs, Tarif, Status, Zeitraum und Steuerdaten, die Stripe erhält. Oryon speichert keine Kartennummern.",
          "Technisch: IP-Adresse, User-Agent, Fehlerprotokolle und Sicherheitsereignisse zur Missbrauchsabwehr und Fehlerdiagnose.",
          "Abstürze der Desktop-App: Wenn der Betreiber einen Sentry- oder GlitchTip-Endpunkt konfiguriert, kann Electron automatisch Minidumps mit App-Version, Betriebssystem, Architektur, Prozessstatus und IP senden. Sie enthalten keine Strategien, Zugangsdaten oder Datenbankinhalte. Du kannst dies unter Konto → Desktop-App deaktivieren.",
          "Hinweise: E-Mail, Telegram- oder Webhook-Ziel und Push-Abonnements, die du einrichtest.",
        ],
      },
      {
        title: "3. Zwecke und Rechtsgrundlagen",
        bullets: [
          "Vertragserfüllung: Konto erstellen, Strategien speichern, Backtests ausführen und das Abonnement verwalten.",
          "Rechtliche Pflichten: Abrechnung, Buchhaltung, Betrugsprävention und Bearbeitung von Reklamationen.",
          "Berechtigtes Interesse: Sicherheit, Nutzungslimits, Produktverbesserung und Fehlerdiagnose mit minimalen Auswirkungen auf deine Privatsphäre.",
          "Einwilligung: optionale Hinweise, externe Integrationen und jede nicht für den Dienst nötige Verarbeitung. Du kannst sie jederzeit widerrufen.",
        ],
      },
      {
        title: "4. Anbieter und Empfänger",
        bullets: [
          "Stripe für Zahlungen, Rechnungen, Steuern und das Abonnement-Portal.",
          "Vercel oder gleichwertige Infrastruktur zum Hosten der Website und Ausführen des Servers.",
          "E-Mail-Anbieter für Verifizierung, Wiederherstellung und aktivierte Hinweise.",
          "Marktdatenanbieter (Binance, Yahoo Finance oder andere) für Kerzen und Preise.",
          "Telegram nur, wenn du diese Integration verbindest.",
          "Sentry oder GlitchTip nur, wenn der Betreiber einen Observability-DSN konfiguriert.",
          "Google AdSense oder Google LLC nur, wenn du Werbung akzeptierst. Es kann Cookie-IDs, IP, Browserdaten und Werbeaktivität verarbeiten, um Anzeigen anzuzeigen und zu messen, auch personalisierte. Du kannst dies ablehnen oder in den Cookie-Einstellungen widerrufen.",
        ],
        paragraphs: [
          "Wir verkaufen keine personenbezogenen Daten und nutzen sie nicht für Werbung Dritter. Einige Anbieter können Daten außerhalb des EWR verarbeiten; dann gelten ihre vertraglichen Garantien und die gesetzlich zulässigen Übermittlungen.",
        ],
      },
      {
        title: "5. Speicherdauer",
        bullets: [
          "Konto- und Produktdaten bleiben erhalten, solange das Konto aktiv ist. Bei Löschung werden sie kaskadierend entfernt, außer was wir für gesetzliche Pflichten oder die Verteidigung von Ansprüchen aufbewahren müssen.",
          "Sitzungen laufen nach 30 Tagen ab. Verifizierungs- und Wiederherstellungstoken laufen ab und werden bei Nutzung ungültig.",
          "Lokale Backups der Desktop-App liegen auf deinem Rechner und unterliegen deiner Kontrolle.",
        ],
      },
      {
        title: "6. Deine Rechte",
        paragraphs: [
          "Du kannst Auskunft, Berichtigung, Löschung, Widerspruch, Einschränkung und Übertragbarkeit verlangen und Einwilligungen widerrufen. Unter /cuenta kannst du einen JSON-Export herunterladen und das Konto löschen. Für andere Anfragen schreibe an oryon.help@outlook.com. Du kannst dich auch bei der Datenschutzbehörde deines Landes beschweren.",
        ],
      },
      {
        title: "7. Sicherheit",
        paragraphs: [
          "Passwörter werden mit scrypt gehasht, Sitzungen mit SHA-256, KI- und Integrationsschlüssel verschlüsselt und Mutationen gegen CSRF geschützt. Kein System ist unfehlbar: Wenn du einen Vorfall bemerkst, schreibe uns sofort.",
        ],
      },
      {
        title: "8. Minderjährige, Cookies und Werbung",
        paragraphs: [
          "Der Dienst richtet sich nicht an Personen unter 18 Jahren. Wir verwenden notwendige Sitzungs- und Sprach-Cookies. Wenn du Werbung akzeptierst, kann Google AdSense Werbe-Cookies setzen und Daten verarbeiten, um Anzeigen anzuzeigen und zu messen; wenn nicht, wird das Skript nicht geladen. Du kannst deine Wahl unter „Cookie-Einstellungen“ in der Fußzeile ändern oder widerrufen. Details stehen in der Cookie-Richtlinie.",
        ],
      },
      {
        title: "9. Änderungen",
        paragraphs: [
          "Wir können diese Richtlinie aufgrund rechtlicher oder produktbezogener Änderungen aktualisieren. Wir veröffentlichen Version und Datum. Bei wesentlichen Änderungen informieren wir über das Konto oder per E-Mail.",
        ],
      },
    ],
  },
];

const IT: ConsentPolicyDoc[] = [
  {
    title: "Informativa sui cookie",
    intro:
      "Oryon non usa cookie pubblicitari né analisi di terze parti. Solo quelli necessari a mantenere la sessione, la lingua e il pagamento.",
    sections: [
      {
        title: "1. Cosa usiamo",
        table: [
          {
            name: "oryon_session",
            purpose: "Mantenere la sessione attiva e proteggere l'account.",
            duration: "30 giorni",
            type: "Essenziale",
          },
          {
            name: "oryon_locale",
            purpose: "Ricordare la lingua scelta.",
            duration: "1 anno",
            type: "Essenziale",
          },
          {
            name: "__stripe_mid / __stripe_sid",
            purpose:
              "Prevenzione delle frodi e funzionamento del pagamento sul dominio di Stripe.",
            duration: "Secondo Stripe",
            type: "Terza parte essenziale",
          },
          {
            name: "Google AdSense (__gads, __gpi, IDE, test_cookie)",
            purpose:
              "Misurare e mostrare annunci, limitare la frequenza e personalizzare la pubblicità. Si attivano solo se accetti gli annunci.",
            duration: "Da giorni a 13 mesi, secondo Google",
            type: "Pubblicità opzionale",
          },
        ],
      },
      {
        title: "2. Archiviazione locale",
        paragraphs: [
          "L'app può salvare nel browser la lingua, la bozza del laboratorio e l'ultima posizione della dashboard per la modalità offline. Questi dati non vengono inviati a terzi e puoi cancellarli dalle impostazioni del browser.",
        ],
      },
      {
        title: "3. Consenso e pubblicità",
        paragraphs: [
          "I cookie essenziali non richiedono consenso preventivo perché sono necessari per il servizio richiesto. I cookie di Google AdSense sono opzionali: lo script AdSense non viene caricato finché non premi «Accetta annunci». Se scegli «Solo essenziali», non viene attivata pubblicità personalizzata.",
          "Puoi revocare il consenso da «Preferenze sui cookie» nel footer. Alla revoca la pagina si ricarica per fermare gli annunci già caricati. Puoi anche gestire la personalizzazione nelle Impostazioni annunci di Google.",
        ],
      },
      {
        title: "4. Come disattivarli",
        paragraphs: [
          "Puoi bloccare o eliminare i cookie dalle impostazioni del browser. Se blocchi oryon_session non potrai accedere. Il pagamento avviene sul dominio di Stripe, che ha la propria informativa sui cookie.",
        ],
      },
      {
        title: "5. Più informazioni",
        paragraphs: [
          "Per il trattamento dei dati personali consulta l'informativa sulla privacy qui sotto.",
        ],
      },
    ],
  },
  {
    title: "Informativa sulla privacy",
    intro:
      "Oryon tratta i dati minimi perché account, laboratorio, avvisi e pagamenti funzionino. Puoi esportare o eliminare il tuo account senza chiedere permesso.",
    sections: [
      {
        title: "1. Titolare del trattamento",
        paragraphs: [
          "Titolare: Hugo Losilla (Oryon, Spagna). Contatto privacy: oryon.help@outlook.com.",
        ],
      },
      {
        title: "2. Dati che trattiamo",
        bullets: [
          "Account: email, nome, hash della password, stato di verifica e sessioni.",
          "Prodotto: strategie, versioni, backtest, deployment, ordini, diario, monitor, backup e impostazioni che crei in Oryon.",
          "Integrazioni: provider, etichetta, stato e credenziali cifrate di IA, Binance, Bybit, cTrader o Telegram. I segreti non vengono mai mostrati in chiaro.",
          "Pagamenti: identificativi cliente e abbonamento di Stripe, piano, stato, periodo e dati fiscali che Stripe riceve. Oryon non memorizza numeri di carta.",
          "Tecnici: indirizzo IP, user agent, registri degli errori ed eventi di sicurezza per prevenire abusi e diagnosticare guasti.",
          "Crash dell'app desktop: se l'operatore configura un endpoint Sentry o GlitchTip, Electron può inviare automaticamente minidump con versione dell'app, sistema operativo, architettura, stato del processo e IP. Non includono strategie, credenziali né il contenuto del database. Puoi disattivarlo in Account → App desktop.",
          "Avvisi: email, destinazione Telegram o webhook e sottoscrizioni push che configuri.",
        ],
      },
      {
        title: "3. Finalità e basi giuridiche",
        bullets: [
          "Eseguire il contratto: creare l'account, salvare strategie, eseguire backtest e gestire l'abbonamento.",
          "Obblighi legali: fatturazione, contabilità, prevenzione delle frodi e gestione dei reclami.",
          "Interesse legittimo: sicurezza, limiti d'uso, miglioramento del prodotto e diagnosi degli errori, con impatto minimo sulla privacy.",
          "Consenso: avvisi opzionali, integrazioni esterne e qualsiasi trattamento non necessario al servizio. Puoi revocarlo quando vuoi.",
        ],
      },
      {
        title: "4. Fornitori e destinatari",
        bullets: [
          "Stripe per pagamenti, fatture, imposte e portale dell'abbonamento.",
          "Vercel o infrastruttura equivalente per ospitare il sito ed eseguire il server.",
          "Fornitore email per verifica, recupero e avvisi che attivi.",
          "Fornitori di dati di mercato (Binance, Yahoo Finance o altri) per candele e prezzi.",
          "Telegram solo se colleghi questa integrazione.",
          "Sentry o GlitchTip solo se l'operatore configura un DSN di osservabilità.",
          "Google AdSense o Google LLC solo se accetti gli annunci. Può trattare identificatori dei cookie, IP, dati del browser e attività pubblicitaria per mostrare e misurare annunci, anche personalizzati. Puoi rifiutarlo o revocarlo dalle preferenze sui cookie.",
        ],
        paragraphs: [
          "Non vendiamo dati personali né li usiamo per pubblicità di terzi. Alcuni fornitori possono trattare dati fuori dal SEE; in tal caso valgono le loro garanzie contrattuali e i trasferimenti consentiti dalla legge.",
        ],
      },
      {
        title: "5. Conservazione",
        bullets: [
          "I dati di account e prodotto sono conservati finché l'account è attivo. Alla cancellazione vengono eliminati a cascata, salvo quanto dobbiamo conservare per obblighi legali o difesa di reclami.",
          "Le sessioni scadono dopo 30 giorni. I token di verifica e recupero scadono e vengono invalidati all'uso.",
          "I backup locali dell'app desktop restano sul tuo computer e li controlli tu.",
        ],
      },
      {
        title: "6. I tuoi diritti",
        paragraphs: [
          "Puoi chiedere accesso, rettifica, cancellazione, opposizione, limitazione e portabilità, e revocare i consensi. In /cuenta puoi scaricare un'esportazione JSON e cancellare l'account. Per altre richieste scrivi a oryon.help@outlook.com. Puoi anche rivolgerti all'autorità per la protezione dei dati del tuo paese.",
        ],
      },
      {
        title: "7. Sicurezza",
        paragraphs: [
          "Le password sono salvate con hash scrypt, le sessioni con hash SHA-256, le chiavi di IA e integrazioni cifrate e le mutazioni protette da CSRF. Nessun sistema è infallibile: se rilevi un incidente, scrivici subito.",
        ],
      },
      {
        title: "8. Minori, cookie e pubblicità",
        paragraphs: [
          "Il servizio non è rivolto a minori di 18 anni. Usiamo cookie essenziali di sessione e lingua. Se accetti gli annunci, Google AdSense può installare cookie pubblicitari e trattare dati per mostrare e misurare annunci; se non accetti, lo script non viene caricato. Puoi cambiare o revocare la scelta da «Preferenze sui cookie» nel footer. I dettagli sono nell'informativa sui cookie.",
        ],
      },
      {
        title: "9. Modifiche",
        paragraphs: [
          "Possiamo aggiornare questa informativa per modifiche legali o di prodotto. Pubblicheremo versione e data. Se la modifica è rilevante, avviseremo tramite l'account o via email.",
        ],
      },
    ],
  },
];

export const CONSENT_POLICIES: Record<Locale, ConsentPolicyDoc[]> = {
  es: ES,
  en: EN,
  pt: PT,
  fr: FR,
  de: DE,
  it: IT,
};

/** Compatibilidad: la versión española sigue siendo la vinculante. */
export const COOKIE_POLICY = ES[0];
export const PRIVACY_POLICY = ES[1];
