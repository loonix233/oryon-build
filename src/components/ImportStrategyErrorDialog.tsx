"use client";

import { useT } from "@/components/I18nProvider";

export interface ImportProblem {
  fileName: string;
  message: string;
  issues: string[];
}

/**
 * Aviso de una importación fallida.
 *
 * No modifica la estrategia ni el estado del editor: al cerrar, todo queda
 * como estaba antes de elegir el archivo. Los errores técnicos van plegados
 * para no llenar la pantalla.
 */
export function ImportStrategyErrorDialog({
  problem,
  onClose,
}: {
  problem: ImportProblem | null;
  onClose: () => void;
}) {
  const t = useT();

  if (!problem) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-error-title"
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/30 p-4 pt-[10vh] backdrop-blur-sm sm:p-6"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-line bg-surface shadow-2xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-line/70 px-6 py-5">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-down">
              {t("Importar JSON")}
            </p>
            <h2
              id="import-error-title"
              className="mt-1 font-display text-[24px] leading-tight text-ink"
            >
              {t("No se pudo importar el archivo")}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Cerrar")}
            className="shrink-0 rounded-full border border-line px-2.5 py-1 font-mono text-[12px] text-muted transition hover:border-accent/40 hover:text-accent"
          >
            ×
          </button>
        </header>

        <div className="px-6 py-5">
          {problem.fileName && (
            <p className="break-all font-mono text-[10px] text-muted">
              {problem.fileName}
            </p>
          )}
          <p className="mt-2 text-[13px] leading-relaxed text-ink/85">
            {problem.message}
          </p>
          <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
            {t("Tu estrategia actual no se ha modificado.")}
          </p>

          {problem.issues.length > 0 && (
            <details className="mt-4 rounded-lg border border-line bg-surface-2/50 p-3">
              <summary className="cursor-pointer text-[11px] text-muted transition hover:text-ink">
                {t("Ver detalles técnicos")}
              </summary>
              <ul className="mt-2 max-h-48 list-disc space-y-1 overflow-auto pl-5 text-[10.5px] leading-relaxed text-muted">
                {problem.issues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            </details>
          )}
        </div>

        <footer className="flex justify-end border-t border-line/70 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90"
          >
            {t("Entendido")}
          </button>
        </footer>
      </div>
    </div>
  );
}
