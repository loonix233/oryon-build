"use client";

import { useEffect, useState } from "react";
import { useT } from "@/components/I18nProvider";

export type ThemeChoice = "light" | "dark" | "system";

const STORAGE_KEY = "oryon-theme";

function resolve(choice: ThemeChoice): "light" | "dark" {
  if (choice !== "system") return choice;
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function applyTheme(choice: ThemeChoice): void {
  document.documentElement.dataset.theme = resolve(choice);
  window.localStorage.setItem(STORAGE_KEY, choice);
}

function storedTheme(): ThemeChoice {
  const value = window.localStorage.getItem(STORAGE_KEY);
  return value === "light" || value === "dark" || value === "system"
    ? value
    : "system";
}

/** Botón compacto de la cabecera: alterna claro y oscuro. */
export function ThemeToggle() {
  const t = useT();
  const [choice, setChoice] = useState<ThemeChoice>("system");

  useEffect(() => {
    const saved = storedTheme();
    // El tema guardado solo existe en el navegador: se aplica al montar.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setChoice(saved);
    applyTheme(saved);

    if (saved !== "system") return;
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("system");
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  const toggle = () => {
    const current = document.documentElement.dataset.theme === "dark";
    const next: ThemeChoice = current ? "light" : "dark";
    setChoice(next);
    applyTheme(next);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      title={t("Cambiar tema")}
      aria-label={t("Cambiar entre tema claro y oscuro")}
      className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-[13px] text-muted transition hover:border-accent/40 hover:text-ink"
    >
      <span aria-hidden>
        {choice === "dark" ? "☾" : choice === "light" ? "☀" : "◐"}
      </span>
    </button>
  );
}

/** Selector completo (claro / oscuro / sistema) para la página de cuenta. */
export function ThemeChoiceGroup() {
  const t = useT();
  const [choice, setChoice] = useState<ThemeChoice>("system");

  useEffect(() => {
    // La preferencia vive en localStorage; se lee al montar en el navegador.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setChoice(storedTheme());
  }, []);

  const options: Array<{ value: ThemeChoice; label: string }> = [
    { value: "light", label: t("Claro") },
    { value: "dark", label: t("Oscuro") },
    { value: "system", label: t("Sistema") },
  ];

  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => {
            setChoice(option.value);
            applyTheme(option.value);
          }}
          className={`rounded-full border px-4 py-1.5 text-[12px] transition ${
            choice === option.value
              ? "border-accent bg-accent/10 text-accent"
              : "border-line text-muted hover:border-accent/40 hover:text-ink"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
