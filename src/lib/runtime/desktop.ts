/**
 * ¿Estamos dentro de la app de escritorio?
 *
 * El servidor local se lanza desde `desktop/main.cjs` con estas variables. La
 * web desplegada no las tiene, así que el mismo código puede comportarse de
 * forma distinta sin ramas repartidas por todo el proyecto.
 */
export function isDesktopRuntime(): boolean {
  return (
    process.env.ORYON_DESKTOP === "1" ||
    process.env.ORYON_SINGLE_USER === "true"
  );
}
