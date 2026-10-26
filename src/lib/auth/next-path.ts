/**
 * Devuelve `next` solo si es una ruta interna. Evita que un enlace de acceso
 * reenviado desde fuera lleve a otro dominio tras iniciar sesión.
 */
export function safeNextPath(
  value: string | string[] | null | undefined,
  fallback: string,
): string {
  const next = Array.isArray(value) ? value[0] : value;

  return next && next.startsWith("/") && !next.startsWith("//")
    ? next
    : fallback;
}
