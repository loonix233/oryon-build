import { formatNumber } from "@/lib/format";

/**
 * El nivel de margen puede ser enorme cuando el margen usado es mínimo.
 * En ese caso es más útil mostrar un límite que doce millones por ciento.
 */
export function formatMarginLevel(margin: number, marginLevel: number): string {
  if (!Number.isFinite(marginLevel) || margin <= 0.01) return "—";
  if (marginLevel >= 10_000) return `> ${formatNumber(10_000, 0)}%`;
  return `${formatNumber(marginLevel, 0)}%`;
}
