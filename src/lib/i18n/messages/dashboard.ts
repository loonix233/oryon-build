/**
 * Traducciones del dashboard y la watchlist.
 *
 * Cada fila mantiene las seis versiones alineadas. El español es la fuente y la
 * versión vinculante.
 */
type DashboardLocale = "en" | "pt" | "fr" | "de" | "it";
type DashboardRow = readonly [
  string,
  string,
  string,
  string,
  string,
  string,
];

const ROWS: readonly DashboardRow[] = [
  [
    "No se encontró el activo. Revisa el símbolo o el mercado.",
    "The asset wasn't found. Check the symbol or market.",
    "Não se encontrou o ativo. Revê o símbolo ou o mercado.",
    "L'actif est introuvable. Vérifie le symbole ou le marché.",
    "Das Asset wurde nicht gefunden. Prüfe Symbol oder Markt.",
    "L'asset non è stato trovato. Controlla il simbolo o il mercato.",
  ],
  [
    "No se pudo comprobar el activo.",
    "The asset could not be checked.",
    "Não foi possível verificar o ativo.",
    "Impossible de vérifier l'actif.",
    "Das Asset konnte nicht geprüft werden.",
    "Impossibile verificare l'asset.",
  ],
];

function build(): Record<DashboardLocale, Record<string, string>> {
  const result = {
    en: {},
    pt: {},
    fr: {},
    de: {},
    it: {},
  } as Record<DashboardLocale, Record<string, string>>;
  for (const [es, en, pt, fr, de, it] of ROWS) {
    result.en[es] = en;
    result.pt[es] = pt;
    result.fr[es] = fr;
    result.de[es] = de;
    result.it[es] = it;
  }
  return result;
}

export const DASHBOARD_MESSAGES = build();
