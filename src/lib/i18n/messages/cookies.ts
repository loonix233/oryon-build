/**
 * Traducciones del detalle del aviso de cookies.
 *
 * Cada fila mantiene las seis versiones alineadas. El español es la fuente y la
 * versión vinculante.
 */
type CookieLocale = "en" | "pt" | "fr" | "de" | "it";
type CookieRow = readonly [string, string, string, string, string, string];

const ROWS: readonly CookieRow[] = [
  [
    "Cookies esenciales",
    "Essential cookies",
    "Cookies essenciais",
    "Cookies essentiels",
    "Notwendige Cookies",
    "Cookie essenziali",
  ],
  [
    "Sesión e idioma. Siempre activas.",
    "Session and language. Always active.",
    "Sessão e idioma. Sempre ativas.",
    "Session et langue. Toujours actives.",
    "Sitzung und Sprache. Immer aktiv.",
    "Sessione e lingua. Sempre attive.",
  ],
  [
    "Cookies publicitarias",
    "Advertising cookies",
    "Cookies publicitários",
    "Cookies publicitaires",
    "Werbe-Cookies",
    "Cookie pubblicitari",
  ],
  [
    "Solo si aceptas. Google AdSense puede usarlas para mostrarte anuncios.",
    "Only if you accept. Google AdSense may use them to show you ads.",
    "Apenas se aceitares. O Google AdSense pode usá-los para te mostrar anúncios.",
    "Uniquement si tu acceptes. Google AdSense peut les utiliser pour t'afficher des annonces.",
    "Nur wenn du zustimmst. Google AdSense kann sie verwenden, um dir Anzeigen zu zeigen.",
    "Solo se accetti. Google AdSense può usarli per mostrarti annunci.",
  ],
  [
    "Analítica",
    "Analytics",
    "Analítica",
    "Analytique",
    "Analyse",
    "Analisi",
  ],
  [
    "No usamos analítica de terceros.",
    "We don't use third-party analytics.",
    "Não usamos analítica de terceiros.",
    "Nous n'utilisons pas d'analytique de tiers.",
    "Wir verwenden keine Analyse-Tools von Drittanbietern.",
    "Non usiamo analisi di terze parti.",
  ],
  [
    "Privacidad y cookies",
    "Privacy and cookies",
    "Privacidade e cookies",
    "Confidentialité et cookies",
    "Datenschutz und Cookies",
    "Privacy e cookie",
  ],
  [
    "Responsable: Hugo Losilla (Oryon, España). Contacto: oryon.help@outlook.com",
    "Controller: Hugo Losilla (Oryon, Spain). Contact: oryon.help@outlook.com",
    "Responsável: Hugo Losilla (Oryon, Espanha). Contacto: oryon.help@outlook.com",
    "Responsable : Hugo Losilla (Oryon, Espagne). Contact : oryon.help@outlook.com",
    "Verantwortlich: Hugo Losilla (Oryon, Spanien). Kontakt: oryon.help@outlook.com",
    "Titolare: Hugo Losilla (Oryon, Spagna). Contatto: oryon.help@outlook.com",
  ],
  [
    "Qué datos tratamos",
    "What data we process",
    "Que dados tratamos",
    "Quelles données nous traitons",
    "Welche Daten wir verarbeiten",
    "Quali dati trattiamo",
  ],
  [
    "Sesión, idioma, preferencias y los datos de tu cuenta. No hacemos perfilado publicitario sin tu permiso.",
    "Session, language, preferences and your account data. We don't build advertising profiles without your permission.",
    "Sessão, idioma, preferências e os dados da tua conta. Não fazemos perfilagem publicitária sem a tua autorização.",
    "Session, langue, préférences et données de ton compte. Nous ne faisons pas de profilage publicitaire sans ton accord.",
    "Sitzung, Sprache, Einstellungen und deine Kontodaten. Ohne deine Erlaubnis erstellen wir keine Werbeprofile.",
    "Sessione, lingua, preferenze e i dati del tuo account. Non creiamo profili pubblicitari senza il tuo consenso.",
  ],
  [
    "Conservación",
    "Retention",
    "Conservação",
    "Conservation",
    "Speicherdauer",
    "Conservazione",
  ],
  [
    "Mientras mantengas la cuenta o hasta que pidas su eliminación.",
    "While your account stays open or until you ask us to delete it.",
    "Enquanto mantiveres a conta ou até pedires a sua eliminação.",
    "Tant que ton compte reste ouvert ou jusqu'à ce que tu demandes sa suppression.",
    "Solange dein Konto besteht oder bis du die Löschung verlangst.",
    "Finché mantieni l'account o fino a quando ne chiedi la cancellazione.",
  ],
  [
    "Tus derechos",
    "Your rights",
    "Os teus direitos",
    "Tes droits",
    "Deine Rechte",
    "I tuoi diritti",
  ],
  [
    "Puedes acceder, rectificar, exportar o eliminar tus datos desde tu cuenta o escribiendo a nuestro correo.",
    "You can access, rectify, export or delete your data from your account or by writing to our email.",
    "Podes aceder, retificar, exportar ou eliminar os teus dados a partir da tua conta ou escrevendo para o nosso e-mail.",
    "Tu peux accéder, rectifier, exporter ou supprimer tes données depuis ton compte ou en écrivant à notre e-mail.",
    "Du kannst deine Daten in deinem Konto einsehen, berichtigen, exportieren oder löschen lassen oder uns eine E-Mail schreiben.",
    "Puoi accedere, rettificare, esportare o eliminare i tuoi dati dal tuo account o scrivendo alla nostra email.",
  ],
  [
    "Elige una opción para cerrar este aviso.",
    "Choose an option to close this notice.",
    "Escolhe uma opção para fechar este aviso.",
    "Choisis une option pour fermer cet avis.",
    "Wähle eine Option, um diesen Hinweis zu schließen.",
    "Scegli un'opzione per chiudere questo avviso.",
  ],
  [
    "Desplázate hasta el final para continuar.",
    "Scroll to the end to continue.",
    "Desliza até ao fim para continuar.",
    "Fais défiler jusqu'en bas pour continuer.",
    "Scrolle bis zum Ende, um fortzufahren.",
    "Scorri fino in fondo per continuare.",
  ],
  [
    "El texto vinculante está en español.",
    "The binding text is in Spanish.",
    "O texto vinculante está em espanhol.",
    "Le texte contraignant est en espagnol.",
    "Der verbindliche Text ist auf Spanisch.",
    "Il testo vincolante è in spagnolo.",
  ],
  [
    "Fin de las políticas.",
    "End of the policies.",
    "Fim das políticas.",
    "Fin des politiques.",
    "Ende der Richtlinien.",
    "Fine delle politiche.",
  ],
  [
    "Para qué",
    "Purpose",
    "Para que",
    "Pourquoi",
    "Zweck",
    "Scopo",
  ],
  [
    "Duración",
    "Duration",
    "Duração",
    "Durée",
    "Dauer",
    "Durata",
  ],
  [
    "Tipo",
    "Type",
    "Tipo",
    "Type",
    "Typ",
    "Tipo",
  ],
  [
    "Política de privacidad",
    "Privacy policy",
    "Política de privacidade",
    "Politique de confidentialité",
    "Datenschutzerklärung",
    "Informativa sulla privacy",
  ],
  [
    "Leer la política completa",
    "Read the full policy",
    "Ler a política completa",
    "Lire la politique complète",
    "Vollständige Richtlinie lesen",
    "Leggi la politica completa",
  ],
];

function build(): Record<CookieLocale, Record<string, string>> {
  const result = {
    en: {},
    pt: {},
    fr: {},
    de: {},
    it: {},
  } as Record<CookieLocale, Record<string, string>>;
  for (const [es, en, pt, fr, de, it] of ROWS) {
    result.en[es] = en;
    result.pt[es] = pt;
    result.fr[es] = fr;
    result.de[es] = de;
    result.it[es] = it;
  }
  return result;
}

export const COOKIE_MESSAGES = build();
