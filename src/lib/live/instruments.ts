import {
  MARKET_UNIVERSE,
  dataSymbolFor,
  marketForBrokerSymbol,
  normalizeSymbol,
} from "@/lib/live/symbols";

/** Grupos que se muestran en los selectores de mercado. */
export const MARKET_GROUPS = ["Divisas", "Cripto", "Metales", "Índices"] as const;
export type MarketGroup = (typeof MARKET_GROUPS)[number];

/** Grupo de mercado al que pertenece el símbolo de la estrategia. */
export function marketGroupFor(symbol: string): MarketGroup {
  const data = dataSymbolFor(symbol);
  const choice = MARKET_UNIVERSE.find(
    (item) => normalizeSymbol(item.data) === normalizeSymbol(data),
  );
  if (choice && (MARKET_GROUPS as readonly string[]).includes(choice.group)) {
    return choice.group as MarketGroup;
  }
  return marketForBrokerSymbol(symbol) === "crypto" ? "Cripto" : "Divisas";
}

/** Los brókeres de cripto suelen llamar BTCUSD (sin la T) al par de datos. */
export function brokerHint(data: string): string {
  return data.endsWith("USDT") ? data.slice(0, -1) : data;
}

/** Instrumentos habituales de un grupo, con el nombre que suele usar el bróker. */
export function instrumentsFor(group: MarketGroup): Array<{
  data: string;
  label: string;
  broker: string;
}> {
  return MARKET_UNIVERSE.filter((item) => item.group === group).map((item) => ({
    data: item.data,
    label: item.label,
    broker: brokerHint(item.data),
  }));
}
