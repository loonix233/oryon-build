import type { Market } from "@/lib/market/types";

/**
 * Calendario mínimo de sesiones.
 *
 * El bot no puede depender de que el proveedor de datos responda para saber si
 * el mercado está abierto: los fines de semana las velas se quedan congeladas y
 * el ciclo acabaría marcando un error cada 30 segundos. Aquí se decide, con la
 * hora UTC, si toca esperar.
 *
 * Es una aproximación deliberadamente conservadora:
 *  - Forex y metales cierran el viernes a las 21:00 UTC.
 *  - Reabren el domingo a las 22:00 UTC (00:00 en la mayoría de brókers).
 *  - Cripto cotiza 24/7.
 *
 * Si el bróker abre antes, se pierde como mucho una hora de señales; si abre
 * después, el ciclo seguirá esperando porque las velas aún estarán viejas.
 */
export function marketClosedNow(
  market: Market,
  now: Date = new Date(),
): boolean {
  if (market === "crypto") return false;

  const day = now.getUTCDay(); // 0 = domingo, 6 = sábado
  const minutes = now.getUTCHours() * 60 + now.getUTCMinutes();

  if (day === 6) return true;
  if (day === 5 && minutes >= 21 * 60) return true;
  if (day === 0 && minutes < 22 * 60) return true;
  return false;
}

/** Texto para la UI: «mercado cerrado hasta el domingo a las 22:00 UTC». */
export function marketClosedLabel(now: Date = new Date()): string {
  const day = now.getUTCDay();
  if (day === 5) return "mercado cerrado hasta el domingo a las 22:00 UTC";
  if (day === 6) return "mercado cerrado hasta el domingo a las 22:00 UTC";
  return "mercado cerrado hasta la próxima apertura";
}
