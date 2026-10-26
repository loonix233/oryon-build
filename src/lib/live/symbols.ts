/**
 * Relación entre el símbolo de la estrategia (Yahoo/Binance) y el símbolo que
 * usa el bróker en MetaTrader 5.
 *
 * El bróker suele añadir sufijos a la misma divisa: `EURUSD.a`, `EURUSDm`,
 * `XAUUSD_pro`. Oryon evalúa las señales con el símbolo de la estrategia y
 * envía la orden al símbolo del bróker, así que solo se permiten variantes de
 * la misma cosa.
 */
export function normalizeSymbol(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function symbolMatchesStrategy(
  strategySymbol: string,
  brokerSymbol: string,
): boolean {
  const strategy = normalizeSymbol(strategySymbol);
  const broker = normalizeSymbol(brokerSymbol);
  if (!strategy || !broker) return false;
  return strategy.startsWith(broker) || broker.startsWith(strategy);
}
