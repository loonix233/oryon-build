"use client";

import { useT } from "@/components/I18nProvider";
import { LocaleMenu } from "@/components/LocaleMenu";
import { ThemeChoiceGroup } from "@/components/ThemeToggle";

/** Preferencias de la cuenta: idioma y tema. */
export function PreferencesPanel() {
  const t = useT();

  return (
    <section className="card-shadow-sm mb-6 rounded-xl border border-line bg-surface p-5">
      <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
        {t("preferencias")}
      </h2>
      <p className="mt-2 max-w-2xl text-[12px] leading-relaxed text-muted">
        {t(
          "Elige el idioma de la interfaz y el tema. Estas preferencias se guardan en este navegador.",
        )}
      </p>

      <div className="mt-4 grid gap-5 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted/70">
            {t("idioma")}
          </span>
          <LocaleMenu />
        </div>
        <div className="flex flex-col gap-2">
          <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted/70">
            {t("tema")}
          </span>
          <ThemeChoiceGroup />
        </div>
      </div>
    </section>
  );
}
