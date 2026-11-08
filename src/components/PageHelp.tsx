"use client";

import { useT } from "@/components/I18nProvider";
/**
 * Desplegable de ayuda reutilizable.
 *
 * Cada sección privada explica qué hace, qué necesita y qué límites tiene, sin
 * salir de la página. Es un <details> nativo: funciona sin JavaScript y el
 * contenido queda accesible para lectores de pantalla.
 */
export interface HelpItem {
  title: string;
  body: string;
}

export function PageHelp({
  label = "Cómo funciona esta sección",
  title,
  intro,
  items,
  note,
  defaultOpen = false,
}: {
  label?: string;
  title: string;
  intro?: string;
  items: HelpItem[];
  note?: string;
  defaultOpen?: boolean;
}) {
  const t = useT();
  return (
    <details
      open={defaultOpen}
      className="group mt-5 rounded-xl border border-line bg-surface/70 px-5 py-4"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 marker:content-none">
        <span className="flex items-center gap-3">
          <span className="flex h-5 w-5 items-center justify-center rounded-full border border-accent/40 font-mono text-[10px] text-accent">
            ?
          </span>
          <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted">
            {t(label)}
          </span>
        </span>
        <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-accent">
          <span className="group-open:hidden">{t("abrir")}</span>
          <span className="hidden group-open:inline">{t("cerrar")}</span>
        </span>
      </summary>

      <div className="mt-4 border-t border-line/70 pt-4">
        <h3 className="font-display text-[20px] leading-snug text-ink">
          {t(title)}
        </h3>
        {intro && (
          <p className="mt-2 max-w-3xl text-[12px] leading-relaxed text-muted">
            {t(intro)}
          </p>
        )}
        <ol className="mt-4 grid gap-3 sm:grid-cols-2">
          {items.map((item, index) => (
            <li
              key={item.title}
              className="rounded-lg border border-line/60 bg-paper/40 px-3.5 py-3"
            >
              <p className="flex items-baseline gap-2 text-[12px] font-medium text-ink">
                <span className="font-mono text-[9.5px] text-accent">
                  {String(index + 1).padStart(2, "0")}
                </span>
                {t(item.title)}
              </p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
                {t(item.body)}
              </p>
            </li>
          ))}
        </ol>
        {note && (
          <p className="mt-3 text-[10.5px] leading-relaxed text-muted/80">
            {t(note)}
          </p>
        )}
      </div>
    </details>
  );
}
