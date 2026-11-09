export interface ChangelogEntry {
  date: string;
  title: string;
  summary: string;
  changes: string[];
  tag: "producto" | "motor" | "confianza" | "infraestructura";
}

/**
 * Changelog mantenido en código: cada despliegue importante deja una entrada.
 * No promete fechas futuras; solo documenta lo que ya está en producción.
 */
export const CHANGELOG: ChangelogEntry[] = [
  {
    date: "2026-11-09",
    title: "Legal, pagos con impuestos y gestión de suscripción",
    summary:
      "Términos, privacidad, cookies, reembolsos y aviso legal, con consentimiento de pago y portal de Stripe.",
    changes: [
      "Páginas legales públicas y enlazadas desde el footer y el pago.",
      "Consentimiento de términos, privacidad y acceso inmediato antes de Stripe.",
      "Stripe Tax, dirección, datos fiscales y facturas desde el portal.",
      "Aviso de cookies esenciales y consentimiento en la lista de espera.",
    ],
    tag: "confianza",
  },
  {
    date: "2026-11-09",
    title: "Monitor, diario, riesgo de copy y escritorio",
    summary:
      "Vigilancia programada, diario de operaciones, backtest con costes reales y app de Windows con bandeja y copias.",
    changes: [
      "Monitor diario/semanal con régimen, umbrales y avisos.",
      "Diario con etiquetas, capturas, lecciones e historial de versiones.",
      "Swap, spread por sesión, filtros horarios, multi-temporalidad y tamaño por riesgo.",
      "Riesgo agregado de copy trading y pausa automática.",
      "TradingView por webhook; Binance/Bybit en solo lectura; cTrader configurado.",
      "Backups SQLite, bandeja, arranque con Windows, notificaciones nativas y crash reporting.",
    ],
    tag: "producto",
  },
  {
    date: "2026-11-09",
    title: "Biblioteca pública, demo en portada y perfiles",
    summary:
      "Oryon deja de ser solo una herramienta privada: hay un escaparate público para comparar y clonar estrategias.",
    changes: [
      "Demo de backtest real en la portada, sin registro, con explicación.",
      "Biblioteca pública con etiquetas, métricas, ranking y clonación.",
      "Perfiles públicos con bio y estadísticas agregadas.",
      "Publicación por versión sin revelar el enlace secreto.",
    ],
    tag: "producto",
  },
  {
    date: "2026-11-09",
    title: "Calidad de ejecución real vs backtest",
    summary:
      "Cada orden real guarda slippage, spread, latencia y rechazo para compararla con la simulación.",
    changes: [
      "Registro de fills, rechazos, latencia y spread por sesión.",
      "Comparación de la curva real con una simulación del mismo periodo.",
      "Aviso cuando la curva real se separa más de 10 puntos.",
    ],
    tag: "motor",
  },
  {
    date: "2026-11-09",
    title: "Backtest de cartera multi-símbolo",
    summary:
      "Varias estrategias comparten capital, límites y correlación en lugar de sumarse como backtests aislados.",
    changes: [
      "Capital compartido y reparto por estrategia.",
      "Límites de posiciones, exposición bruta y pérdida diaria.",
      "Penalización por correlación con ventana móvil.",
      "Métricas conjuntas y contribución por estrategia.",
    ],
    tag: "motor",
  },
  {
    date: "2026-11-08",
    title: "Centro de riesgo y avisos salientes",
    summary:
      "Un kill switch global no destructivo y avisos reales por correo, Telegram, webhook y push.",
    changes: [
      "Parada global que cierra solo posiciones de Oryon.",
      "Avisos de parada, fallo, límite diario, runner caído, señal ejecutada y orden rechazada.",
      "Webhook firmado con HMAC-SHA256.",
      "Watchdog del runner y resumen de la parada global.",
    ],
    tag: "confianza",
  },
  {
    date: "2026-11-08",
    title: "Descarga de escritorio robusta",
    summary:
      "La página de descarga ya no depende de que GitHub responda durante el prerender.",
    changes: [
      "Consulta de latest.yml en tiempo de petición.",
      "Caché en memoria y fallback al estado vacío.",
      "Avisos en logs sin romper la página.",
    ],
    tag: "infraestructura",
  },
];
