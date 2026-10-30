"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "@/components/I18nProvider";
import { LOCALES, LOCALE_COOKIE, type Locale } from "@/lib/i18n/config";

const SHORT: Record<Locale, string> = {
  es: "ES",
  en: "EN",
  pt: "PT",
  fr: "FR",
  de: "DE",
  it: "IT",
};

function Globe() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className="h-3.5 w-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.6 2.5 15.4 0 18M12 3c-2.5 2.6-2.5 15.4 0 18" />
    </svg>
  );
}

function Check() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className="h-3.5 w-3.5 text-accent"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
    >
      <path d="m5 12 5 5L20 6" />
    </svg>
  );
}

/**
 * Selector de idioma con menú propio.
 *
 * Se usa en la cabecera (compacto) y en preferencias (con el nombre completo).
 * La elección se guarda en cookie y se recarga para que el servidor traduzca.
 */
export function LocaleMenu({ compact = false }: { compact?: boolean }) {
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const current = LOCALES.find((item) => item.code === locale) ?? LOCALES[0];

  useEffect(() => {
    if (!open) return;

    const onPointer = (event: MouseEvent) => {
      if (wrapperRef.current?.contains(event.target as Node)) return;
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const choose = (code: Locale) => {
    // eslint-disable-next-line react-hooks/immutability
    document.cookie = `${LOCALE_COOKIE}=${code}; path=/; max-age=31536000; samesite=lax`;
    window.location.reload();
  };

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Idioma"
        className={`flex items-center gap-1.5 rounded-full border transition ${
          open
            ? "border-accent/50 bg-accent/[0.06] text-ink"
            : "border-line text-muted hover:border-accent/40 hover:text-ink"
        } ${compact ? "h-8 px-2.5" : "h-9 px-3.5"}`}
      >
        <Globe />
        {compact ? (
          <span className="font-mono text-[10px] tracking-[0.08em]">
            {SHORT[locale]}
          </span>
        ) : (
          <span className="text-[12px]">{current.label}</span>
        )}
        <span
          aria-hidden
          className={`text-[8px] transition ${open ? "rotate-180" : ""}`}
        >
          ▾
        </span>
      </button>

      {open ? (
        <div
          role="listbox"
          className="absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-xl border border-line bg-paper p-1.5 shadow-xl"
        >
          {LOCALES.map((item) => {
            const active = item.code === locale;
            return (
              <button
                key={item.code}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => choose(item.code)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition ${
                  active
                    ? "bg-accent/[0.07] text-ink"
                    : "text-muted hover:bg-surface-2 hover:text-ink"
                }`}
              >
                <span className="inline-flex w-7 shrink-0 justify-center rounded border border-line px-1 py-0.5 font-mono text-[8.5px] text-muted">
                  {SHORT[item.code]}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12px]">{item.label}</span>
                  <span className="block font-mono text-[9px] uppercase tracking-[0.12em] text-muted/70">
                    {item.code}
                  </span>
                </span>
                {active ? <Check /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
