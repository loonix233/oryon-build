"use client";

import { useLocale } from "@/components/I18nProvider";
import { LOCALES, LOCALE_COOKIE } from "@/lib/i18n/config";

/** Selector de idioma: guarda la elección en una cookie y recarga. */
export function LocaleSelect({ compact = false }: { compact?: boolean }) {
  const locale = useLocale();

  return (
    <select
      value={locale}
      onChange={(event) => {
        document.cookie = `${LOCALE_COOKIE}=${event.target.value}; path=/; max-age=31536000; samesite=lax`;
        window.location.reload();
      }}
      aria-label="Idioma"
      className={`field-sm cursor-pointer ${
        compact ? "w-[92px]" : "w-[130px]"
      }`}
    >
      {LOCALES.map((item) => (
        <option key={item.code} value={item.code}>
          {item.label}
        </option>
      ))}
    </select>
  );
}
