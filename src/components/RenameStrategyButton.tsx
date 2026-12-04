"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/components/I18nProvider";

/**
 * Cambia el nombre de la estrategia desde la ficha o el despliegue.
 * Usa un diálogo propio porque `window.prompt` no existe en Electron.
 * El nombre se guarda en la estrategia y en la última versión (para el EA y
 * las exportaciones).
 */
export function RenameStrategyButton({
  strategyId,
  currentName,
  className = "",
}: {
  strategyId: string;
  currentName: string;
  className?: string;
}) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(currentName);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.select(), 40);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const openDialog = () => {
    setName(currentName);
    setError(null);
    setOpen(true);
  };

  const save = async () => {
    const next = name.trim().replace(/\s+/g, " ").slice(0, 80);
    if (!next) {
      setError(t("El nombre no puede estar vacío."));
      return;
    }
    if (next === currentName.trim()) {
      setOpen(false);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const response = await fetch(`/api/strategies/${strategyId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: next }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string }
        | null;
      if (!response.ok || !payload?.ok) {
        setError(payload?.error ?? t("No se pudo cambiar el nombre."));
        return;
      }
      setOpen(false);
      router.refresh();
    } catch {
      setError(t("No se pudo cambiar el nombre."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        className={
          className ||
          "rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] text-muted transition hover:border-accent/40 hover:text-accent"
        }
      >
        ✎ {t("Renombrar")}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/35 p-4 backdrop-blur-sm"
          onClick={() => {
            if (!saving) setOpen(false);
          }}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-label={t("Renombrar")}
            onClick={(event) => event.stopPropagation()}
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
            className="w-full max-w-sm rounded-xl border border-line bg-paper p-5 shadow-xl"
          >
            <h2 className="font-display text-[20px] leading-none text-ink">
              {t("Renombrar")}
            </h2>
            <label className="mt-4 flex flex-col gap-1.5">
              <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
                {t("Nuevo nombre del bot")}
              </span>
              <input
                ref={inputRef}
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={80}
                autoFocus
                className="rounded-lg border border-line bg-surface px-3 py-2 text-[13px] text-ink outline-none focus:border-accent/60"
              />
            </label>
            {error && (
              <p className="mt-2 text-[11px] leading-relaxed text-down">{error}</p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={saving}
                className="rounded-full border border-line px-4 py-2 text-[11px] text-muted transition hover:border-line/80 hover:text-ink disabled:opacity-40"
              >
                {t("Cancelar")}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-full border border-accent bg-accent px-4 py-2 text-[11px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-40"
              >
                {saving ? t("Guardando.") : t("Guardar")}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
