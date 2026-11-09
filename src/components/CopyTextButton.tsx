"use client";

import { useState } from "react";
import { useT } from "@/components/I18nProvider";

export function CopyTextButton({
  value,
  label = "Copiar",
  className,
}: {
  value: string;
  label?: string;
  className?: string;
}) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(false);

  async function copy() {
    setError(false);
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2_000);
    } catch {
      setError(true);
    }
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={() => void copy()}
        className={
          className ??
          "rounded-full border border-line px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-muted transition hover:border-accent/40 hover:text-accent"
        }
      >
        {copied ? t("Copiado") : t(label)}
      </button>
      {error && (
        <span className="text-[10px] text-down">
          {t("No se pudo copiar; selecciónalo a mano.")}
        </span>
      )}
    </span>
  );
}
