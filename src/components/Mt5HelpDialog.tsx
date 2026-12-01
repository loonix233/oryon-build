"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "@/components/I18nProvider";

/**
 * Diálogo para cuando hace falta MetaTrader 5 y no está disponible.
 *
 * Solo dos caminos: si no está instalado, descarga + reiniciar Oryon; si está
 * instalado pero cerrado, abrirlo e iniciar sesión. Nada de mensajes técnicos
 * del puente ni comandos.
 */
export function Mt5HelpDialog({
  open,
  onClose,
  onReady,
}: {
  open: boolean;
  onClose: () => void;
  onReady?: () => void;
}) {
  const t = useT();
  const [installed, setInstalled] = useState<boolean | null>(null);
  const [checking, setChecking] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!open || !window.oryonDesktop) return;
    let alive = true;
    void window.oryonDesktop.mt5
      ?.status()
      .then((status) => {
        if (alive) setInstalled(status.installed);
      })
      .catch(() => null);
    return () => {
      alive = false;
    };
  }, [open]);

  if (!open) return null;

  const check = async () => {
    setChecking(true);
    setFailed(false);
    try {
      const response = await fetch("/api/live/status", { cache: "no-store" });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean }
        | null;
      if (response.ok && payload?.ok) {
        onReady?.();
        onClose();
        return;
      }
      setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setChecking(false);
    }
  };

  // Portal a <body>: este diálogo puede abrirse desde tarjetas con transform
  // (hover:-translate-y-0.5) y overflow-hidden, que recortarían el modal.
  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/40 px-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("MetaTrader 5")}
        className="card-shadow-sm w-full max-w-md rounded-xl border border-line bg-surface"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-line/70 px-5 py-3.5">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-accent">
              {t("MetaTrader 5")}
            </p>
            <p className="mt-1 text-[15px] leading-tight text-ink">
              {installed === false
                ? t("Necesitas MetaTrader 5")
                : t("MetaTrader 5 no está conectado")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Cerrar")}
            className="rounded-full px-1.5 text-[16px] leading-none text-muted transition hover:text-ink"
          >
            ×
          </button>
        </div>

        <div className="px-5 py-4">
          <p className="text-[12.5px] leading-relaxed text-muted">
            {installed === false
              ? t(
                  "No hemos detectado MetaTrader 5 en este PC. Instálalo y reinicia Oryon para poder operar.",
                )
              : t(
                  "Ábrelo e inicia sesión con tu cuenta del bróker; Oryon se conecta solo en unos segundos.",
                )}
          </p>

          {failed ? (
            <p className="mt-2 text-[11px] leading-relaxed text-down">
              {t(
                "Sigue sin conectar. Abre MetaTrader 5, inicia sesión y vuelve a comprobar.",
              )}
            </p>
          ) : null}

          <div className="mt-4 flex flex-wrap justify-end gap-2">
            {installed === false ? (
              <>
                <a
                  href="https://www.metatrader5.com/es/download"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="rounded-full bg-accent px-4 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90"
                >
                  {t("Descargar MetaTrader 5")}
                </a>
                <button
                  type="button"
                  onClick={() => void window.oryonDesktop?.relaunch()}
                  className="rounded-full border border-line px-4 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
                >
                  {t("Ya lo he instalado: reiniciar Oryon")}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => void check()}
                disabled={checking}
                className="rounded-full bg-accent px-4 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-60"
              >
                {checking ? t("Comprobando…") : t("Comprobar conexión")}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
