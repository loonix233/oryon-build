"use client";

import { LocaleSelect } from "@/components/LocaleSelect";
import { ThemeChoiceGroup } from "@/components/ThemeToggle";

/** Preferencias de la cuenta: idioma y tema. */
export function PreferencesPanel() {
  return (
    <section className="card-shadow-sm mb-6 rounded-xl border border-line bg-surface p-5">
      <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
        preferencias
      </h2>
      <p className="mt-2 max-w-2xl text-[12px] leading-relaxed text-muted">
        Elige el idioma de la interfaz y el tema. Estas preferencias se guardan
        en este navegador.
      </p>

      <div className="mt-4 grid gap-5 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted/70">
            idioma
          </span>
          <LocaleSelect />
        </div>
        <div className="flex flex-col gap-2">
          <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted/70">
            tema
          </span>
          <ThemeChoiceGroup />
        </div>
      </div>
    </section>
  );
}
