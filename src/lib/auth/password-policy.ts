/**
 * Política de contraseñas.
 *
 * Una contraseña fuerte cumple cuatro requisitos: 8 caracteres, mayúscula,
 * minúscula y número. Si no los cumple, Oryon no la rechaza: avisa, pide una
 * casilla de responsabilidad y deja continuar. La decisión es del usuario, pero
 * nunca ocurre en silencio.
 */

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 200;

export interface PasswordChecks {
  /** Longitud recomendada para una contraseña fuerte. */
  length: boolean;
  /** Al menos una letra minúscula. */
  lower: boolean;
  /** Al menos una letra mayúscula. */
  upper: boolean;
  /** Al menos un número. */
  digit: boolean;
}

export function passwordChecks(value: string): PasswordChecks {
  return {
    length: value.length >= PASSWORD_MIN_LENGTH,
    lower: /\p{Ll}/u.test(value),
    upper: /\p{Lu}/u.test(value),
    digit: /\d/.test(value),
  };
}

export function isStrongPassword(value: string): boolean {
  const checks = passwordChecks(value);
  return checks.length && checks.lower && checks.upper && checks.digit;
}

/**
 * Hay que marcar la casilla de responsabilidad. Se pide con cualquier
 * contraseña que no sea fuerte; las vacías se rechazan aparte.
 */
export function needsWeakAcceptance(value: string): boolean {
  return value.length > 0 && !isStrongPassword(value);
}

/** Requisitos que faltan, en el orden en que se muestran en la interfaz. */
export interface PasswordIssue {
  key: "length" | "lower" | "upper" | "digit";
  ok: boolean;
}

export function passwordIssues(value: string): PasswordIssue[] {
  const checks = passwordChecks(value);
  return [
    { key: "length", ok: checks.length },
    { key: "upper", ok: checks.upper },
    { key: "lower", ok: checks.lower },
    { key: "digit", ok: checks.digit },
  ];
}

/**
 * Error de validación. `acceptWeak` perdona cualquier contraseña débil: el
 * usuario ya ha aceptado el riesgo. Nunca se acepta una contraseña vacía ni
 * una que supere el máximo de la base.
 */
export function passwordError(
  value: unknown,
  options: { acceptWeak?: boolean } = {},
): string | null {
  if (typeof value !== "string" || value.length === 0) {
    return "Escribe una contraseña.";
  }
  if (value.length > PASSWORD_MAX_LENGTH) {
    return "La contraseña es demasiado larga.";
  }
  if (!isStrongPassword(value) && options.acceptWeak !== true) {
    return "La contraseña es débil: usa al menos 8 caracteres, una mayúscula, una minúscula y un número, o marca la casilla para usarla igualmente.";
  }
  return null;
}
