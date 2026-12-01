/**
 * Fechas en la zona horaria de España peninsular (Europe/Madrid).
 *
 * Las cuotas se reinician a las 00:00 de Madrid para todos los usuarios, vivan
 * donde vivan. El cálculo se hace con `Intl`, que conoce los cambios de hora
 * (CET/CEST), en lugar de sumar o restar horas a mano.
 */
const ZONE = "Europe/Madrid";

const FORMATTER = new Intl.DateTimeFormat("en-GB", {
  timeZone: ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

interface ZoneParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function zoneParts(date: Date): ZoneParts {
  const parts = FORMATTER.formatToParts(date);
  const read = (type: string): number => {
    const part = parts.find((item) => item.type === type);
    return part ? Number(part.value) : 0;
  };
  return {
    year: read("year"),
    month: read("month"),
    day: read("day"),
    hour: read("hour"),
    minute: read("minute"),
    second: read("second"),
  };
}

/** Desfase de Madrid respecto a UTC, en milisegundos, en ese instante. */
function zoneOffsetMs(date: Date): number {
  const parts = zoneParts(date);
  // La hora de pared leída como si fuera UTC menos el instante real.
  const asIfUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  return asIfUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** Clave del día en Madrid: `2026-11-26`. */
export function madridDayKey(date: Date): string {
  const parts = zoneParts(date);
  const month = String(parts.month).padStart(2, "0");
  const day = String(parts.day).padStart(2, "0");
  return `${parts.year}-${month}-${day}`;
}

/**
 * Instante UTC en el que empieza el día actual en Madrid.
 *
 * Se corrige una vez el desfase porque el día del cambio de hora el offset de
 * medianoche no es el mismo que el de la hora consultada.
 */
export function madridDayStart(date: Date): Date {
  const parts = zoneParts(date);
  const midnightUtc = Date.UTC(parts.year, parts.month - 1, parts.day);

  let start = midnightUtc - zoneOffsetMs(date);
  const check = zoneParts(new Date(start));
  if (check.hour !== 0 || check.minute !== 0 || check.second !== 0) {
    start = midnightUtc - zoneOffsetMs(new Date(start));
  }
  return new Date(start);
}

/**
 * Próxima medianoche en Madrid (00:00 del día siguiente).
 *
 * Se calcula sumando 25 h al inicio del día actual y volviendo a tomar el
 * inicio de ese día: cubre los días de 23 y 25 h del cambio de hora.
 */
export function madridNextDayStart(date: Date): Date {
  return madridDayStart(new Date(madridDayStart(date).getTime() + 25 * 3_600_000));
}

/**
 * Instante UTC en el que empezó el mes actual en Madrid (día 1 a las 00:00).
 *
 * Las cuotas mensuales de los planes de pago se reinician aquí, no con una
 * ventana móvil de 30 días.
 */
export function madridMonthStart(date: Date): Date {
  const parts = zoneParts(date);
  const firstUtc = Date.UTC(parts.year, parts.month - 1, 1);

  let start = firstUtc - zoneOffsetMs(date);
  const check = zoneParts(new Date(start));
  if (
    check.day !== 1 ||
    check.hour !== 0 ||
    check.minute !== 0 ||
    check.second !== 0
  ) {
    start = firstUtc - zoneOffsetMs(new Date(start));
  }
  return new Date(start);
}
