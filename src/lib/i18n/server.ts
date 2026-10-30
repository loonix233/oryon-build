import { cookies } from "next/headers";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  isLocale,
  type Locale,
} from "@/lib/i18n/config";
import { dictionaryFor } from "@/lib/i18n/dictionaries";

/** Idioma guardado en la cookie (o español por defecto). */
export async function getLocale(): Promise<Locale> {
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
