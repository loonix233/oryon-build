"use client";

import { useT } from "@/components/I18nProvider";

/** Botón de impresión: en el navegador abre «Guardar como PDF». */
export function PrintButton() {
  const t = useT();

  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90"
    >
      {t("Imprimir o guardar PDF")}
    </button>
  );
}
