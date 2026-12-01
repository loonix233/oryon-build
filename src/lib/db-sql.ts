/**
 * Utilidades para el SQL en crudo.
 *
 * Prisma parametriza los valores, pero **no** los identificadores (nombres de
 * tabla o de columna): esos van dentro del texto de la consulta. Todo
 * identificador que llegue a un `$queryRawUnsafe`/`$executeRawUnsafe` debe
 * pasar por `sqlIdentifier`, aunque hoy venga de una constante.
 */
const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;

export function sqlIdentifier(name: string): string {
  if (!IDENTIFIER.test(name)) {
    throw new Error(`Identificador SQL no válido: ${JSON.stringify(name)}`);
  }
  return name;
}
