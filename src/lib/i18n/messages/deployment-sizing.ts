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
