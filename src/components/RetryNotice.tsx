"use client";

import { useT } from "@/components/I18nProvider";
/**
 * Aviso en vivo bajo un error 429: el servidor ya dijo cuánto falta, pero un
 * número quieto envejece mal. Aquí se descuenta segundo a segundo.
 */
export function RetryNotice({ remaining }: { remaining: number }) {
  const t = useT();
  if (remaining <= 0) return null;

  return (
    <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.16em] text-down/80">
      {t("Podrás volver a calcular en")} {remaining} {t("s")}
    </p>
  );
}
