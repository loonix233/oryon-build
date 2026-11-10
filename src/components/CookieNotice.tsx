"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useT } from "@/components/I18nProvider";

const KEY = "oryon-cookie-consent-v2";
const BETA_MODE =
  /^(1|true|yes)$/i.test(process.env.NEXT_PUBLIC_BETA_MODE?.trim() ?? "");
const ADSENSE_CLIENT = BETA_MODE
  ? ""
  : process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim() ?? "";

export interface CookieConsentValue {
  essential: true;
  ads: boolean;
  date: string;
}

function readConsent(): CookieConsentValue | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CookieConsentValue>;
    if (parsed.essential !== true) return null;
    return {
      essential: true,
      ads: parsed.ads === true,
      date: typeof parsed.date === "string" ? parsed.date : "",
    };
  } catch {
    return null;
  }
}

export function CookieNotice() {
  const t = useT();
  const [visible, setVisible] = useState(false);
  const [hasChoice, setHasChoice] = useState(false);

  useEffect(() => {
    // Se lee tras el primer pintado para no romper la hidratación: en el
    // servidor no hay localStorage. El retardo es imperceptible.
    const timer = window.setTimeout(() => {
      const stored = readConsent();
      setHasChoice(Boolean(stored));
      setVisible(!stored);
    }, 60);
    const open = () => {
      setHasChoice(Boolean(readConsent()));
      setVisible(true);
    };
    window.addEventListener("oryon:open-cookie-preferences", open);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("oryon:open-cookie-preferences", open);
    };
  }, []);

  // Mientras el aviso está abierto no se puede desplazar la página de fondo.
  useEffect(() => {
    if (!visible) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [visible]);

  // Si el usuario se va a otra pestaña sin elegir, al volver se le recuerda.
  useEffect(() => {
    const reopen = () => {
      if (document.visibilityState !== "visible") return;
      const stored = readConsent();
      setHasChoice(Boolean(stored));
      if (!stored) setVisible(true);
    };
    document.addEventListener("visibilitychange", reopen);
    window.addEventListener("focus", reopen);
    return () => {
      document.removeEventListener("visibilitychange", reopen);
      window.removeEventListener("focus", reopen);
    };
  }, []);

  function save(ads: boolean) {
    const value: CookieConsentValue = {
      essential: true,
      ads,
      date: new Date().toISOString(),
    };
    try {
      window.localStorage.setItem(KEY, JSON.stringify(value));
    } catch {
      // Si el navegador bloquea el almacenamiento, se mantiene la elección
      // solo durante esta página.
    }
    window.dispatchEvent(
      new CustomEvent("oryon:consent-changed", { detail: value }),
    );
    setHasChoice(true);
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/45 p-4 backdrop-blur-sm sm:items-center"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cookie-title"
        aria-describedby="cookie-description"
        className="w-full max-w-md overflow-hidden rounded-2xl border border-line bg-paper shadow-2xl"
      >
        <div className="h-1 w-full bg-accent" />
        <div className="p-5">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                className="h-5 w-5"
                aria-hidden="true"
              >
                <path
                  d="M21 12.8A8.5 8.5 0 1 1 11.2 3a3.2 3.2 0 0 0 4 4 3.2 3.2 0 0 0 4 4 3.2 3.2 0 0 0 1.8 1.8Z"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="8.5" cy="10" r=".8" fill="currentColor" />
                <circle cx="12" cy="15" r=".8" fill="currentColor" />
                <circle cx="7" cy="15.5" r=".8" fill="currentColor" />
              </svg>
            </div>
            <div className="min-w-0">
              <h2
                id="cookie-title"
                className="font-display text-[19px] leading-tight text-ink"
              >
                {t("Preferencias de cookies")}
              </h2>
              <p
                id="cookie-description"
                className="mt-2 text-[12px] leading-relaxed text-muted"
              >
                {ADSENSE_CLIENT
                  ? t(
                      "Usamos cookies esenciales para la sesión y el idioma. Si aceptas, Google AdSense puede usar cookies publicitarias y datos para mostrarte anuncios. Puedes cambiar tu elección cuando quieras.",
                    )
                  : t(
                      "Solo usamos cookies esenciales para la sesión y el idioma. Sin publicidad ni analítica de terceros.",
                    )}
                {hasChoice
                  ? ` · ${t("Puedes cambiarlo desde el footer")}`
                  : ""}
              </p>
            </div>
          </div>

          <details className="mt-4 rounded-lg border border-line/70 bg-surface-2/40 px-3 py-2">
            <summary className="cursor-pointer list-none text-[11px] font-medium text-accent marker:content-none">
              {t("Más información")}
            </summary>
            <div className="mt-3 space-y-3 text-[11px] leading-relaxed text-muted">
              <div>
                <p className="font-medium text-ink">
                  {t("Cookies esenciales")}
                </p>
                <p>{t("Sesión e idioma. Siempre activas.")}</p>
              </div>
              {ADSENSE_CLIENT && (
                <div>
                  <p className="font-medium text-ink">
                    {t("Cookies publicitarias")}
                  </p>
                  <p>
                    {t(
                      "Solo si aceptas. Google AdSense puede usarlas para mostrarte anuncios.",
                    )}
                  </p>
                </div>
              )}
              <div>
                <p className="font-medium text-ink">{t("Analítica")}</p>
                <p>{t("No usamos analítica de terceros.")}</p>
              </div>
              <Link
                href="/legal/cookies"
                target="_blank"
                rel="noreferrer"
                className="inline-block text-accent hover:underline"
              >
                {t("Leer la política completa")}
              </Link>
            </div>
          </details>

          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
            {ADSENSE_CLIENT && (
              <Link
                href="/legal/cookies"
                className="rounded-full px-3 py-2 text-center text-[11px] text-muted transition hover:text-accent"
              >
                {t("Preferencias")}
              </Link>
            )}
            <button
              type="button"
              onClick={() => save(false)}
              autoFocus
              className="rounded-full border border-line bg-surface px-4 py-2 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
            >
              {ADSENSE_CLIENT ? t("Solo esenciales") : t("Entendido")}
            </button>
            {ADSENSE_CLIENT && (
              <button
                type="button"
                onClick={() => save(true)}
                className="rounded-full bg-accent px-4 py-2 text-[11px] font-medium text-paper transition hover:bg-accent/90"
              >
                {t("Aceptar anuncios")}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
