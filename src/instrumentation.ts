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
 * Next llama a este hook cuando una ruta o un render falla. Sentry lo traduce
 * a un evento con la ruta, el método y el contexto del router.
 */
export const onRequestError: Instrumentation.onRequestError =
  Sentry.captureRequestError;
