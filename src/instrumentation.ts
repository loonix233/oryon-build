/**
 * Arranque del motor en vivo.
 *
 * Se ejecuta una vez al iniciar el servidor Next, antes de atender peticiones.
 * Aquí los temporizadores viven fuera de cualquier petición, así que el piloto
 * sigue revisando el mercado aunque nadie tenga la web abierta.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.ORYON_DISABLE_RUNTIME === "1") return;
  // En Vercel no hay MetaTrader ni puente local: no hay nada que vigilar.
  if (process.env.VERCEL) return;

  try {
    const runtime = await import("./lib/live/runtime");
    await runtime.ensureRuntime();
    runtime.startScheduler();

    // Y, si esta instalación está emparejada con la web, pregunta cada pocos
    // segundos qué debe ejecutar. Así los bots se manejan desde el navegador.
    const remote = await import("./lib/live/remote");
    remote.startRemoteRunner();

    // Si el cliente ya conectó su Telegram, se retoma la escucha sin que
    // tenga que volver a iniciar sesión al abrir la app.
    const telegram = await import("./lib/telegram/client");
    await telegram.resumeTelegram();
  } catch {
    // Sin base de datos todavía (por ejemplo, en el build) no hay nada que
    // arrancar; las páginas lo reintentarán al cargar.
  }
}
