import * as Sentry from "@sentry/nextjs";
import type { Instrumentation } from "next";
import { installStructuredConsole } from "@/lib/observability/logger";

/**
 * Arranque del motor en vivo.
 *
 * Se ejecuta una vez al iniciar el servidor Next, antes de atender peticiones.
 * Aquí los temporizadores viven fuera de cualquier petición, así que el piloto
 * sigue revisando el mercado aunque nadie tenga la web abierta.
 *
 * Además inicializa Sentry/GlitchTip y los logs estructurados.
 */
export async function register() {
  installStructuredConsole();

  if (process.env.NEXT_RUNTIME === "edge") {
    await import("./sentry.edge.config");
    return;
  }

  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  await import("./sentry.server.config");

  // El runtime en vivo, el runner remoto, el watchdog y Telegram necesitan un
  // proceso persistente. En Vercel (serverless) cada instancia arrancaría sus
  // propios timers y podría duplicar ciclos o intentar hablar con un MT5 que no
  // existe. Solo se activan en la app de escritorio.
  const desktopRuntime = process.env.ORYON_DESKTOP_AUTOLOGIN === "true";
  if (!desktopRuntime || process.env.ORYON_DISABLE_RUNTIME === "1") return;

  try {
    const runtime = await import("./lib/live/runtime");
    await runtime.ensureRuntime();
    runtime.startScheduler();

    // Y, si esta instalación está emparejada con la web, pregunta cada pocos
    // segundos qué debe ejecutar. Así los bots se manejan desde el navegador.
    const remote = await import("./lib/live/remote");
    remote.startRemoteRunner();

    // Vigila que el PC del piloto siga vivo aunque nadie abra la web.
    const watchdog = await import("./lib/runner/watchdog");
    watchdog.ensureRunnerWatchdog();

    // En el PC no hay cron: revisa las alertas de precio cada minuto para que
    // el correo salga solo cuando se toque el take profit o el stop loss.
    const alerts = await import("./lib/alerts/price-alerts");
    alerts.ensurePriceAlertRuntime();

    // La cuenta personal es la que lee los canales privados donde ya estás:
    // no hace falta meter ningún bot como administrador. Si además hay token
    // de bot, se retoma también; los mensajes repetidos se descartan solos.
    try {
      const telegram = await import("./lib/telegram/client");
      await telegram.resumeTelegram();
    } catch {
      // Sin sesión guardada no hay nada que retomar.
    }

    try {
      const bot = await import("./lib/telegram/bot");
      await bot.resumeTelegramBot();
    } catch {
      // Sin token de bot no hay nada que retomar.
    }
  } catch {
    // Sin base de datos todavía (por ejemplo, en el build) no hay nada que
    // arrancar; las páginas lo reintentarán al cargar.
  }
}

/**
 * Next llama a este hook cuando una ruta o un render falla.
 *
 * Se envía a Sentry si hay DSN y, sobre todo, se guarda en nuestra base con
 * aviso por correo: así hay errores visibles en producción sin depender de una
 * cuenta externa.
 */
export const onRequestError: Instrumentation.onRequestError = async (
  error,
  request,
  context,
) => {
  await Sentry.captureRequestError(error, request, context);

  // Prisma no existe en el runtime edge: solo se registra en Node.
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  try {
    const { recordServerError } = await import("./lib/observability/error-store");
    const digest =
      typeof error === "object" && error !== null && "digest" in error
        ? String((error as { digest?: unknown }).digest ?? "")
        : "";
    await recordServerError({
      message: error instanceof Error ? error.message : String(error),
      digest,
      path: request.path,
      method: request.method,
    });
  } catch {
    // El registro de errores nunca debe tumbar la respuesta.
  }
};

