"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { getCountries, getCountryCallingCode } from "libphonenumber-js";

/**
 * Teléfono con selector de país.
 *
 * La lista sale de libphonenumber: están todos los países y sus prefijos
 * reales. Los nombres se traducen con `Intl.DisplayNames` en español.
 */
interface Option {
  code: string;
  name: string;
  dial: string;
}

const REGION_NAMES = (() => {
  try {
    return new Intl.DisplayNames(["es"], { type: "region" });
  } catch {
    return null;
  }
})();

const COUNTRIES: Option[] = getCountries()
  .map((code) => {
    let dial = "";
    try {
      dial = getCountryCallingCode(code);
    } catch {
      dial = "";
    }
    return {
      code,
      name: REGION_NAMES?.of(code) ?? code,
      dial,
    };
  })
  .filter((country) => country.dial)
  .sort((a, b) => a.name.localeCompare(b.name, "es"));

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

export function PhoneInput({
  dial,
  number,
  onDialChange,
  onNumberChange,
  disabled = false,
}: {
  dial: string;
  number: string;
  onDialChange: (dial: string) => void;
  onNumberChange: (number: string) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const wrapperRef = useRef<HTMLDivElement>(null);
  const numberRef = useRef<HTMLInputElement>(null);

  const selected =
    COUNTRIES.find((country) => country.dial === dial) ?? COUNTRIES[0];

  const filtered = useMemo(() => {
    const needle = normalize(query);
    if (!needle) return COUNTRIES;

    const digits = needle.replace(/\D/g, "");
    return COUNTRIES.filter((country) => {
      if (normalize(country.name).includes(needle)) return true;
      if (country.code.toLowerCase() === needle) return true;
      return digits.length > 0 && country.dial.startsWith(digits);
    });
  }, [query]);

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

  return (
    <div ref={wrapperRef} className="relative flex gap-1.5">
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          setQuery("");
          setOpen((current) => !current);
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="field-sm flex w-[86px] shrink-0 items-center gap-1 font-mono disabled:opacity-50"
      >
        <span className="inline-flex w-5 shrink-0 justify-center rounded border border-line px-0.5 font-mono text-[8.5px] text-muted">
          {selected.code}
        </span>
        <span>+{selected.dial}</span>
        <span className="ml-auto text-[8px] text-muted">▾</span>
      </button>

      <input
        ref={numberRef}
        value={number}
        onChange={(event) => onNumberChange(event.target.value)}
        disabled={disabled}
        inputMode="tel"
        autoComplete="tel-national"
        placeholder="600 111 222"
        aria-label="Número de teléfono"
        className="field-sm min-w-0 flex-1 font-mono disabled:opacity-50"
      />

      {open ? (
        <div className="absolute left-0 top-full z-50 mt-1 w-[300px] max-w-[80vw] overflow-hidden rounded-lg border border-line bg-paper shadow-xl">
          <div className="border-b border-line/70 p-2">
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar país o prefijo…"
              className="field-sm w-full"
              aria-label="Buscar país"
            />
          </div>
          <div className="max-h-60 overflow-auto" role="listbox">
            {filtered.length === 0 ? (
              <p className="px-3 py-3 text-[11px] text-muted">
                No hay coincidencias.
              </p>
            ) : (
              filtered.map((country) => (
                <button
                  key={`${country.code}-${country.dial}`}
                  type="button"
                  role="option"
                  aria-selected={
                    country.code === selected.code && country.dial === selected.dial
                  }
                  onClick={() => {
                    onDialChange(country.dial);
                    setOpen(false);
                    numberRef.current?.focus();
                  }}
                  className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12px] transition hover:bg-surface-2 ${
                    country.code === selected.code && country.dial === selected.dial
                      ? "bg-accent/[0.06] text-ink"
                      : "text-muted"
                  }`}
                >
                  <span className="inline-flex w-7 shrink-0 justify-center rounded border border-line px-1 font-mono text-[9px] text-muted">
                    {country.code}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{country.name}</span>
                  <span className="font-mono text-[10.5px] text-muted">
                    +{country.dial}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
