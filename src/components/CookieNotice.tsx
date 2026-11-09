"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useT } from "@/components/I18nProvider";

const KEY = "oryon-cookie-notice-v1";

export function CookieNotice() {
  const t = useT();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        setVisible(!window.localStorage.getItem(KEY));
      } catch {
        setVisible(true);
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 px-4 pb-4">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-paper/95 px-4 py-3 shadow-xl backdrop-blur">
        <p className="min-w-0 flex-1 text-[11.5px] leading-relaxed text-muted">
          {t(
            "Solo usamos cookies esenciales para la sesión y el idioma. Sin publicidad ni analítica de terceros.",
          )}{" "}
          <Link href="/legal/cookies" className="text-accent hover:underline">
            {t("Más información")}
          </Link>
        </p>
        <button
          type="button"
          onClick={() => {
            try {
              window.localStorage.setItem(KEY, "1");
            } catch {
              // Si el navegador bloquea el almacenamiento, se oculta igual.
            }
            setVisible(false);
          }}
          className="rounded-full bg-accent px-4 py-1.5 text-[11px] font-medium text-paper transition hover:bg-accent/90"
        >
          {t("Entendido")}
        </button>
      </div>
    </div>
  );
}
