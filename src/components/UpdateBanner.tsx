"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useT } from "@/components/I18nProvider";

/**
 * Aviso flotante de la app de escritorio.
 *
 * Prioridad: actualización lista > actualización descargando > MetaTrader 5
 * sin instalar o sin conectar. Es pequeño, no bloquea y se puede cerrar.
 */
export function UpdateBanner() {
  const t = useT();
  const [state, setState] = useState<OryonDesktopUpdateState | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [mt5, setMt5] = useState<{ installed: boolean } | null>(null);
  const [online, setOnline] = useState<boolean | null>(null);

  useEffect(() => {
    const updates = window.oryonDesktop?.updates;
    if (!updates) return;

    let alive = true;
    void updates
      .getState()
      .then((next) => {
        if (!alive) return;
        setState(next);
        // Comprobación al abrir: si hay una versión nueva, el aviso sale solo.
        if (next.status === "idle" || next.status === "current") {
          void updates.check().then((checked) => {
            if (alive) setState(checked);
          });
        }
      })
      .catch(() => null);

    const off = updates.onStatus((next) => {
      if (!alive) return;
      setState(next);
      // Un aviso nuevo vuelve a mostrarse aunque se hubiera cerrado.
      if (next.status === "downloading" || next.status === "ready") {
        setDismissed(false);
      }
    });

    // Mientras la app siga abierta, comprueba cada 6 horas.
    const timer = setInterval(
      () => {
        void updates.check().catch(() => null);
      },
      6 * 60 * 60_000,
    );

    return () => {
      alive = false;
      off?.();
      clearInterval(timer);
    };
  }, []);

  // MetaTrader 5: solo dentro de la app, para avisar si falta o está cerrado.
  useEffect(() => {
    if (!window.oryonDesktop) return;
    let alive = true;

    void window.oryonDesktop.mt5
      ?.status()
      .then((status) => {
        if (alive) setMt5({ installed: status.installed });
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
    const timer = setInterval(() => void checkOnline(), 60_000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  if (dismissed) return null;

  const newer = Boolean(
    state?.latestVersion && state.latestVersion !== state.currentVersion,
  );
  const update =
    newer &&
    (state?.status === "ready" ||
      state?.status === "downloading" ||
      state?.status === "available");

  const mt5Missing = online === false && mt5?.installed === false;
  const mt5Offline = online === false && mt5?.installed !== false;

  if (!update && !mt5Missing && !mt5Offline) return null;

  const install = async () => {
    setInstalling(true);
    await window.oryonDesktop?.updates.install().catch(() => null);
    setInstalling(false);
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 w-[320px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-accent/35 bg-surface card-shadow-sm">
      <div className="flex items-center justify-between gap-3 border-b border-line/70 px-4 py-2.5">
        <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-accent">
          {update
            ? t("Actualizaciones")
            : mt5Missing
              ? t("MetaTrader 5 no detectado")
              : t("MetaTrader 5 no conectado")}
        </p>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label={t("cerrar")}
          className="rounded-full px-1.5 text-[15px] leading-none text-muted transition hover:text-ink"
        >
          ×
        </button>
      </div>

      <div className="px-4 py-3">
        {update ? (
          <>
            <p className="text-[12.5px] leading-relaxed text-ink">
              {state?.status === "ready"
                ? `${t("Última disponible")}: v${state.latestVersion}`
                : `${t("Descargando la actualización…")} ${state?.percent ?? 0}%`}
            </p>

            {state?.status === "ready" ? (
              <button
                type="button"
                onClick={() => void install()}
                disabled={installing}
                className="mt-3 w-full rounded-full bg-accent px-4 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90 disabled:opacity-60"
              >
                {installing ? t("Reiniciando…") : t("Reiniciar e instalar")}
              </button>
            ) : (
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                <div
                  className="h-full rounded-full bg-accent transition-[width]"
                  style={{ width: `${Math.max(2, state?.percent ?? 0)}%` }}
                />
              </div>
            )}
          </>
        ) : (
          <>
            <p className="text-[12.5px] leading-relaxed text-ink">
              {mt5Missing
                ? t(
                    "Sin MetaTrader 5 no se pueden enviar órdenes. Descárgalo, instálalo y reinicia Oryon para que lo detecte.",
                  )
                : t(
                    "Abre el terminal e inicia sesión; Oryon se conecta solo en unos segundos.",
                  )}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {mt5Missing ? (
                <>
                  <a
                    href="https://www.metatrader5.com/es/download"
                    target="_blank"
                    rel="noreferrer noopener"
                    className="rounded-full bg-accent px-4 py-1.5 text-[12px] font-medium text-paper transition hover:bg-accent/90"
                  >
                    {t("Descargar MT5")}
                  </a>
                  <button
                    type="button"
                    onClick={() => void window.oryonDesktop?.relaunch()}
                    className="rounded-full border border-line px-4 py-1.5 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
                  >
                    {t("Reiniciar Oryon")}
                  </button>
                </>
              ) : (
                <Link
                  href="/operar#mt5"
                  className="rounded-full border border-line px-4 py-1.5 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent"
                >
                  {t("Cómo conectarlo")}
                </Link>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
