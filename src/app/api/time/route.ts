/**
 * Hora del servidor para la app de escritorio.
 *
 * La app la usa para anclar las cuotas: así cambiar la hora del PC no altera
 * el momento en que se reinician. No expone nada del usuario.
 *
 * `Date.now()` hace que el handler se ejecute en cada petición (con Cache
 * Components no se prerenderiza) y la cabecera evita que lo guarde un proxy.
 */
export async function GET() {
  return Response.json(
    { now: Date.now() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
