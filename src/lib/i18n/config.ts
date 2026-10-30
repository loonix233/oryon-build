/**
 * Idiomas de la interfaz.
 *
 * El español es el idioma fuente: las claves de los diccionarios son el propio
 * texto en español. Si falta una traducción, se muestra el original.
 */
export const LOCALES = [
  { code: "es", label: "Español" },
  { code: "en", label: "English" },
  { code: "pt", label: "Português" },
  { code: "fr", label: "Français" },
  { code: "de", label: "Deutsch" },
  { code: "it", label: "Italiano" },
] as const;

export type Locale = (typeof LOCALES)[number]["code"];

export const DEFAULT_LOCALE: Locale = "es";
export const LOCALE_COOKIE = "oryon_locale";

export function isLocale(value: string | undefined | null): value is Locale {
  return Boolean(value) && LOCALES.some((item) => item.code === value);
}
