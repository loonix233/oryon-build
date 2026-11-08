"use client";

import { useEffect, useMemo, useState } from "react";
import { exportToMql5 } from "@/lib/strategy/mql5";
import type { Strategy } from "@/lib/strategy/schema";
import { useT } from "@/components/I18nProvider";

interface ExportMql5DialogProps {
  open: boolean;
  strategy: Strategy;
  onClose: () => void;
}

export function ExportMql5Dialog({
  open,
  strategy,
  onClose,
}: ExportMql5DialogProps) {
  const t = useT();
  const [copied, setCopied] = useState<"idle" | "ok" | "error">("idle");

  const result = useMemo(
    () => (open ? exportToMql5(strategy) : null),
    [open, strategy],
  );

  useEffect(() => {
    if (copied === "idle") return;
    const timer = setTimeout(() => setCopied("idle"), 2_000);
    return () => clearTimeout(timer);
  }, [copied]);

  if (!open || !result) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result.code);
      setCopied("ok");
      return;
    } catch {
      // Algunos navegadores o contextos sin permisos bloquean la API moderna.
    }

    const area = document.createElement("textarea");
    area.value = result.code;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();

    try {
      const ok = document.execCommand("copy");
      setCopied(ok ? "ok" : "error");
    } catch {
      setCopied("error");
    } finally {
      area.remove();
    }
  };

  const download = () => {
    const blob = new Blob([result.code], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = result.fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mql5-title"
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/30 p-4 pt-[6vh] backdrop-blur-sm sm:p-6 sm:pt-[8vh]"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-3xl rounded-2xl border border-line bg-surface shadow-2xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-line/70 px-6 py-5">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.28em] text-accent">
              {t("exportar")}
            </p>
            <h2
              id="mql5-title"
              className="mt-1.5 font-display text-[26px] leading-none tracking-tight text-ink"
            >
              {t("Expert advisor para MetaTrader 5")}
            </h2>
            <p className="mt-2 max-w-xl text-[12px] leading-relaxed text-muted">
              {t("Código MQL5 generado desde esta definición. Compílalo en MetaEditor y pruébalo en el Strategy Tester antes de operar.")}
            </p>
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full border border-line bg-surface-2/50 px-2.5 py-1 font-mono text-[10px] text-muted">
              {result.fileName}
            </span>
            <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted/60">
              {result.code.split("\n").length} {t("líneas ·")} {strategy.symbol} ·{" "}
              {strategy.timeframe}
            </span>
          </div>

          <section className="mt-4 rounded-xl border border-accent-2/30 bg-accent-2/[0.05] px-4 py-3">
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-accent-2">
              {t("antes de usarlo")}
            </p>
            <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-ink/70">
              {result.warnings.map((warning) => (
                <li key={warning} className="flex gap-2">
                  <span aria-hidden="true" className="text-accent-2">
                    ·
                  </span>
                  <span>{warning}</span>
                </li>
              ))}
            </ul>
          </section>

          <pre className="mt-4 max-h-[46vh] overflow-auto rounded-xl border border-line bg-ink/[0.04] p-4 font-mono text-[10px] leading-[1.6] text-ink/80">
            {result.code}
          </pre>

          <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-line bg-surface px-4 py-2 text-[12px] text-muted transition hover:text-ink"
            >
              {t("Cerrar")}
            </button>
            <button
              type="button"
              onClick={copy}
              className="rounded-full border border-line bg-surface px-4 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
            >
              {copied === "ok"
                ? t("Copiado")
                : copied === "error"
                  ? t("No se pudo copiar")
                  : t("Copiar código")}
            </button>
            <button
              type="button"
              onClick={download}
              className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90"
            >
              {t("Descargar .mq5")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
