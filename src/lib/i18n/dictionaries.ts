import type { Locale } from "@/lib/i18n/config";
import de from "@/lib/i18n/messages/de";
import en from "@/lib/i18n/messages/en";
import fr from "@/lib/i18n/messages/fr";
import it from "@/lib/i18n/messages/it";
import pt from "@/lib/i18n/messages/pt";

export type Dictionary = Record<string, string>;

export const DICTIONARIES: Record<Exclude<Locale, "es">, Dictionary> = {
  en,
  pt,
  fr,
  de,
  it,
};

export function dictionaryFor(locale: Locale): Dictionary {
  return locale === "es" ? {} : DICTIONARIES[locale];
}
