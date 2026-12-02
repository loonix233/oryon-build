/**
 * Modelos de bot del laboratorio.
 *
 * El español es la clave; las etiquetas y los controles se alinean en los
 * cinco idiomas. Las descripciones largas viven en `lib/strategy/models.ts`.
 */
type Locale = "en" | "pt" | "fr" | "de" | "it";
type Row = readonly [string, string, string, string, string, string];

const ROWS: readonly Row[] = [
  [
    "Modelo de bot",
    "Bot model",
    "Modelo de bot",
    "Modèle de bot",
    "Bot-Modell",
    "Modello di bot",
  ],
  [
    "Simulable",
    "Simulable",
    "Simulável",
    "Simulable",
    "Simulierbar",
    "Simulabile",
  ],
  [
    "Aproximado",
    "Approximate",
    "Aproximado",
    "Approché",
    "Näherung",
    "Approssimato",
  ],
  [
    "Solo etiqueta",
    "Label only",
    "Apenas etiqueta",
    "Étiquette seule",
    "Nur Etikett",
    "Solo etichetta",
  ],
  [
    "Aplicar ajustes",
    "Apply settings",
    "Aplicar ajustes",
    "Appliquer les réglages",
    "Einstellungen anwenden",
    "Applica impostazioni",
  ],
  [
    "Cargar plantilla",
    "Load template",
    "Carregar modelo",
    "Charger le modèle",
    "Vorlage laden",
    "Carica modello",
  ],
  [
    "Horizonte",
    "Horizon",
    "Horizonte",
    "Horizon",
    "Horizont",
    "Orizzonte",
  ],
  [
    "Esto reemplazará los indicadores y condiciones actuales. ¿Continuar?",
    "This will replace the current indicators and conditions. Continue?",
    "Isto substituirá os indicadores e condições atuais. Continuar?",
    "Cela remplacera les indicateurs et conditions actuels. Continuer ?",
    "Dadurch werden die aktuellen Indikatoren und Bedingungen ersetzt. Fortfahren?",
    "Questo sostituirà gli indicatori e le condizioni attuali. Continuare?",
  ],
  [
    "El motor actual no simula este modelo. El backtest usará las reglas que definas.",
    "The current engine does not simulate this model. The backtest will use the rules you define.",
    "O motor atual não simula este modelo. O backtest usará as regras que definires.",
    "Le moteur actuel ne simule pas ce modèle. Le backtest utilisera les règles que vous définissez.",
    "Die aktuelle Engine simuliert dieses Modell nicht. Der Backtest verwendet die von dir definierten Regeln.",
    "Il motore attuale non simula questo modello. Il backtest userà le regole che definisci.",
  ],
  [
    "Scalping",
    "Scalping",
    "Scalping",
    "Scalping",
    "Scalping",
    "Scalping",
  ],
  [
    "Day Trading",
    "Day Trading",
    "Day Trading",
    "Day Trading",
    "Day Trading",
    "Day Trading",
  ],
  [
    "Swing Trading",
    "Swing Trading",
    "Swing Trading",
    "Swing Trading",
    "Swing Trading",
    "Swing Trading",
  ],
  [
    "Position Trading",
    "Position Trading",
    "Position Trading",
    "Position Trading",
    "Position Trading",
    "Position Trading",
  ],
  [
    "Grid Trading",
    "Grid Trading",
    "Grid Trading",
    "Grid Trading",
    "Grid Trading",
    "Grid Trading",
  ],
  [
    "Arbitraje",
    "Arbitrage",
    "Arbitragem",
    "Arbitrage",
    "Arbitrage",
    "Arbitraggio",
  ],
  [
    "Trend Following",
    "Trend Following",
    "Trend Following",
    "Trend Following",
    "Trend Following",
    "Trend Following",
  ],
  [
    "Martingala",
    "Martingale",
    "Martingala",
    "Martingale",
    "Martingala",
    "Martingala",
  ],
  [
    "Buscar estrategia…",
    "Search strategy…",
    "Procurar estratégia…",
    "Rechercher une stratégie…",
    "Strategie suchen…",
    "Cerca strategia…",
  ],
  [
    "Buscar estrategia",
    "Search strategy",
    "Procurar estratégia",
    "Rechercher une stratégie",
    "Strategie suchen",
    "Cerca strategia",
  ],
  [
    "No hay estrategias que coincidan.",
    "No strategies match.",
    "Não há estratégias que correspondam.",
    "Aucune stratégie ne correspond.",
    "Keine Strategien gefunden.",
    "Nessuna strategia corrisponde.",
  ],
  [
    "Buscar indicador…",
    "Search indicator…",
    "Procurar indicador…",
    "Rechercher un indicateur…",
    "Indikator suchen…",
    "Cerca indicatore…",
  ],
  [
    "Buscar indicador",
    "Search indicator",
    "Procurar indicador",
    "Rechercher un indicateur",
    "Indikator suchen",
    "Cerca indicatore",
  ],
  [
    "No hay indicadores que coincidan.",
    "No indicators match.",
    "Não há indicadores que correspondam.",
    "Aucun indicateur ne correspond.",
    "Keine Indikatoren gefunden.",
    "Nessun indicatore corrisponde.",
  ],
];

function build(): Record<Locale, Record<string, string>> {
  const result = {
    en: {},
    pt: {},
    fr: {},
    de: {},
    it: {},
  } as Record<Locale, Record<string, string>>;
  for (const [es, en, pt, fr, de, it] of ROWS) {
    result.en[es] = en;
    result.pt[es] = pt;
    result.fr[es] = fr;
    result.de[es] = de;
    result.it[es] = it;
  }
  return result;
}

export const STRATEGY_MODEL_MESSAGES = build();
