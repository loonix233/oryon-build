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
