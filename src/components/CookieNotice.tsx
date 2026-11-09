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
    const timer = window.setTimeout(() => {
      const stored = readConsent();
      setHasChoice(Boolean(stored));
      setVisible(!stored);
    }, 250);
    const open = () => setVisible(true);
    window.addEventListener("oryon:open-cookie-preferences", open);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("oryon:open-cookie-preferences", open);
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
    <div className="fixed inset-x-0 bottom-0 z-40 px-4 pb-4">
      <div className="mx-auto flex max-w-4xl flex-col gap-3 rounded-xl border border-line bg-paper/95 px-4 py-3 shadow-xl backdrop-blur">
        <p className="text-[11.5px] leading-relaxed text-muted">
          {ADSENSE_CLIENT
            ? t(
                "Usamos cookies esenciales para la sesión y el idioma. Si aceptas, Google AdSense puede usar cookies publicitarias y datos para mostrarte anuncios. Puedes cambiar tu elección cuando quieras.",
              )
            : t(
                "Solo usamos cookies esenciales para la sesión y el idioma. Sin publicidad ni analítica de terceros.",
              )}{" "}
          <Link href="/legal/cookies" className="text-accent hover:underline">
            {t("Más información")}
          </Link>
          {hasChoice ? ` · ${t("Puedes cambiarlo desde el footer")}` : ""}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {ADSENSE_CLIENT && (
            <button
              type="button"
              onClick={() => save(true)}
              className="rounded-full bg-accent px-4 py-1.5 text-[11px] font-medium text-paper transition hover:bg-accent/90"
            >
              {t("Aceptar anuncios")}
            </button>
          )}
          <button
            type="button"
            onClick={() => save(false)}
            className="rounded-full border border-line bg-surface px-4 py-1.5 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent"
          >
            {ADSENSE_CLIENT ? t("Solo esenciales") : t("Entendido")}
          </button>
          {ADSENSE_CLIENT && (
            <Link
              href="/legal/cookies"
              className="rounded-full px-3 py-1.5 text-[11px] text-muted transition hover:text-accent"
            >
              {t("Preferencias")}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
