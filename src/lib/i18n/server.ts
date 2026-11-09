import { cookies, headers } from "next/headers";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  isLocale,
  type Locale,
} from "@/lib/i18n/config";
import { dictionaryFor } from "@/lib/i18n/dictionaries";

/**
 * Idioma de la petición. Prioridad:
 * 1. `?lang=xx`, que el proxy convierte en cabecera (para hreflang/SEO).
 * 2. Cookie de idioma guardada por el usuario.
 * 3. Español.
 */
export async function getLocale(): Promise<Locale> {
  const headerStore = await headers();
  const fromHeader = headerStore.get("x-oryon-locale");
  if (isLocale(fromHeader)) return fromHeader;

  const store = await cookies();
  const value = store.get(LOCALE_COOKIE)?.value;
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

/** Traductor para componentes de servidor. */
export async function getT(): Promise<(key: string) => string> {
  const locale = await getLocale();
  const dictionary = dictionaryFor(locale);
  return (key: string) => dictionary[key] ?? key;
}
