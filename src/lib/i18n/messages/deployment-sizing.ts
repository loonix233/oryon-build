type Locale = "en" | "pt" | "fr" | "de" | "it";
type Row = readonly [string, string, string, string, string, string];

const ROWS: readonly Row[] = [
  [
    "Tamaño por operación",
    "Size per trade",
    "Tamanho por operação",
    "Taille par opération",
    "Größe pro Trade",
    "Dimensione per operazione",
  ],
  [
    "Importe",
    "Amount",
    "Montante",
    "Montant",
    "Betrag",
    "Importo",
  ],
  [
    "Lotes",
    "Lots",
    "Lotes",
    "Lots",
    "Lots",
    "Lotti",
  ],
  [
    "El lote se ajusta al mínimo y al paso del bróker.",
    "The lot is adjusted to the broker's minimum and step.",
    "O lote ajusta-se ao mínimo e ao passo do bróker.",
    "Le lot est ajusté au minimum et au pas du courtier.",
    "Das Los wird an das Minimum und die Schrittweite des Brokers angepasst.",
    "Il lotto viene adattato al minimo e al passo del broker.",
  ],
  [
    "Máximo de operaciones abiertas",
    "Maximum open trades",
    "Máximo de operações abertas",
    "Nombre maximal d'opérations ouvertes",
    "Max. offene Trades",
    "Numero massimo di operazioni aperte",
  ],
  [
    "Cerrar al alcanzar",
    "Close at",
    "Fechar ao atingir",
    "Clôturer à",
    "Schließen bei",
    "Chiudi a",
  ],
  [
    "veces el riesgo (R). 0 = usar la estrategia.",
    "times the risk (R). 0 = use the strategy.",
    "vezes o risco (R). 0 = usar a estratégia.",
    "fois le risque (R). 0 = utiliser la stratégie.",
    "Mal das Risiko (R). 0 = Strategie verwenden.",
    "volte il rischio (R). 0 = usa la strategia.",
  ],
  [
    "operaciones",
    "trades",
    "operações",
    "opérations",
    "Trades",
    "operazioni",
  ],
  [
    "· límite diario",
    "· daily limit",
    "· limite diário",
    "· limite quotidienne",
    "· Tageslimit",
    "· limite giornaliero",
  ],
  [
    "Operativa",
    "Operation",
    "Operativa",
    "Opération",
    "Betrieb",
    "Operatività",
  ],
  [
    "Escribe el número exacto que quieras.",
    "Type the exact number you want.",
    "Escreve o número exato que quiseres.",
    "Écrivez le nombre exact que vous voulez.",
    "Gib die genaue Zahl ein, die du möchtest.",
    "Scrivi il numero esatto che vuoi.",
  ],
  [
    "Tamaño y riesgo",
    "Size and risk",
    "Tamanho e risco",
    "Taille et risque",
    "Größe und Risiko",
    "Dimensione e rischio",
  ],
];

function build(): Record<Locale, Record<string, string>> {
  const result: Record<Locale, Record<string, string>> = {
    en: {},
    pt: {},
    fr: {},
    de: {},
    it: {},
  };

  for (const [es, en, pt, fr, de, it] of ROWS) {
    result.en[es] = en;
    result.pt[es] = pt;
    result.fr[es] = fr;
    result.de[es] = de;
    result.it[es] = it;
  }

  return result;
}

export const DEPLOYMENT_SIZING_MESSAGES = build();
