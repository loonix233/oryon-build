"use client";

import { useT } from "@/components/I18nProvider";

export function CookiePreferencesButton() {
  const t = useT();
  return (
    <button
      type="button"
      onClick={() =>
        window.dispatchEvent(new Event("oryon:open-cookie-preferences"))
      }
      className="transition hover:text-accent"
    >
      {t("Preferencias de cookies")}
    </button>
  );
}
