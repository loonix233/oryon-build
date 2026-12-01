"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/components/I18nProvider";

/**
 * Guía para conectar MetaTrader 5 cuando el puente no responde.
 *
 * Primero distingue si el terminal está instalado (lo dice la app de
 * escritorio) y luego explica los tres pasos: instalarlo, entrar con la cuenta
 * y dejarlo abierto para que Oryon se conecte solo.
 */
export function Mt5SetupCard() {
  const t = useT();
  const router = useRouter();
  const [installed, setInstalled] = useState<boolean | null>(null);
  const [checking, setChecking] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const mt5 = window.oryonDesktop?.mt5;
    if (!mt5) return;
    void mt5
      .status()
      .then((status) => setInstalled(status.installed))
      .catch(() => setInstalled(null));
  }, []);

  const check = async () => {
    setChecking(true);
    setFailed(false);
    try {
      const response = await fetch("/api/live/status", { cache: "no-store" });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean }
        | null;
      if (response.ok && payload?.ok) {
        router.refresh();
        return;
      }
      setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setChecking(false);
    }
  };

  return (
    <section
      id="mt5"
      className="mt-4 rounded-xl border border-accent/25 bg-accent/[0.035] px-5 py-4"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="font-mono text-[9px] uppercase tracking-[0.22em] text-accent">
            {t("Conecta MetaTrader 5")}
          </h2>
          <p className="mt-1.5 max-w-2xl text-[12px] leading-relaxed text-muted">
            {installed === false
              ? t("No hemos detectado MetaTrader 5 en este PC.")
              : t(
                  "Oryon envía las órdenes a MetaTrader 5 en tu propio PC. Sigue estos pasos y se conectará solo.",
                )}
          </p>
          <ol className="mt-3 grid gap-1.5 text-[12px] leading-relaxed text-ink/85">
            <li>
              <span className="font-mono text-[10px] text-accent">1.</span>{" "}
              {t("Instala MetaTrader 5")}
              {installed === false ? " — " : ""}
              {installed === false ? (
                <a
                  href="https://www.metatrader5.com/es/download"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="text-accent underline decoration-accent/30 underline-offset-2"
                >
                  {t("Descargar MetaTrader 5")}
                </a>
              ) : null}
            </li>
            <li>
              <span className="font-mono text-[10px] text-accent">2.</span>{" "}
              {t("Ábrelo e inicia sesión con tu cuenta del bróker (mejor demo).")}
            </li>
            <li>
              <span className="font-mono text-[10px] text-accent">3.</span>{" "}
              {t("Déjalo abierto: Oryon se conecta al terminal y ya puede operar.")}
            </li>
          </ol>
          {failed ? (
            <p className="mt-2 text-[11px] leading-relaxed text-down">
              {t(
                "Sigue sin conectar. Abre MetaTrader 5, inicia sesión y vuelve a comprobar.",
              )}
            </p>
          ) : null}
        </div>

        <div className="flex shrink-0 flex-col items-stretch gap-2 sm:items-end">
          {installed === false ? (
            <>
              <a
                href="https://www.metatrader5.com/es/download"
                target="_blank"
                rel="noreferrer noopener"
                className="rounded-full bg-accent px-4 py-1.5 text-center text-[12px] font-medium text-paper transition hover:bg-accent/90"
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
