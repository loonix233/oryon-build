"use client";

import { useEffect, useState } from "react";
import { useT } from "@/components/I18nProvider";

/**
 * Aviso de MetaTrader 5 en las pantallas que lo necesitan.
 *
 * - Sin terminal instalado: enlace directo de descarga y botón para reiniciar
 *   Oryon cuando termine de instalarlo.
 * - Instalado pero cerrado: recordatorio de abrirlo e iniciar sesión.
 *
 * No pinta nada en la web ni cuando el puente ya está conectado.
 */
export function Mt5Notice() {
  const t = useT();
  const [installed, setInstalled] = useState<boolean | null>(null);
  const [online, setOnline] = useState<boolean | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (!window.oryonDesktop) return;
    let alive = true;

    void window.oryonDesktop.mt5
      ?.status()
      .then((status) => {
        if (alive) setInstalled(status.installed);
      })
      .catch(() => null);

    const checkOnline = async () => {
      try {
        const response = await fetch("/api/live/status", { cache: "no-store" });
        const payload = (await response.json().catch(() => null)) as
          | { ok?: boolean }
          | null;
        if (alive) setOnline(Boolean(response.ok && payload?.ok));
      } catch {
        if (alive) setOnline(false);
      }
    };

    void checkOnline();
    return () => {
      alive = false;
    };
  }, []);

  if (online === null && installed === null) return null;
  if (installed !== false && online !== false) return null;

  const missing = installed === false;

  const check = async () => {
    setChecking(true);
    try {
      const response = await fetch("/api/live/status", { cache: "no-store" });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean }
        | null;
      setOnline(Boolean(response.ok && payload?.ok));
    } catch {
      setOnline(false);
    } finally {
      setChecking(false);
    }
  };

  return (
    <section className="mb-6 rounded-xl border border-accent/30 bg-accent/[0.05] px-4 py-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-accent">
            {missing ? t("Necesitas MetaTrader 5") : t("MetaTrader 5 está cerrado")}
          </p>
          <p className="mt-1 max-w-2xl text-[11.5px] leading-relaxed text-muted">
            {missing
              ? t(
                  "Sin MetaTrader 5 no se pueden enviar órdenes. Descárgalo, instálalo y reinicia Oryon para que lo detecte.",
                )
              : t(
                  "Ábrelo e inicia sesión con tu cuenta del bróker; Oryon se conecta solo en unos segundos.",
                )}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {missing ? (
            <>
              <a
                href="https://www.metatrader5.com/es/download"
                target="_blank"
                rel="noreferrer noopener"
                className="rounded-full bg-accent px-4 py-1.5 text-[12px] font-medium text-paper transition hover:bg-accent/90"
              >
                {t("Descargar MetaTrader 5")}
              </a>
              <button
                type="button"
                onClick={() => void window.oryonDesktop?.relaunch()}
                className="rounded-full border border-line bg-surface px-4 py-1.5 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
              >
                {t("Ya lo he instalado: reiniciar Oryon")}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => void check()}
              disabled={checking}
              className="rounded-full border border-line bg-surface px-4 py-1.5 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent disabled:opacity-50"
            >
              {checking ? t("Comprobando…") : t("Comprobar conexión")}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
