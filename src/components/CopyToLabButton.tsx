"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/components/I18nProvider";
import { saveLabDraft } from "@/lib/strategy/draft";
import type { Strategy } from "@/lib/strategy/schema";

/** Copia una estrategia compartida/importada al borrador del laboratorio. */
export function CopyToLabButton({ strategy }: { strategy: Strategy }) {
  const t = useT();
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  return (
    <div className="flex flex-col items-start gap-1.5">
      <button
        type="button"
        onClick={() => {
          const saved = saveLabDraft(strategy);
          if (!saved) {
            setFailed(true);
            return;
          }
          router.push("/lab");
        }}
        className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90"
      >
        {t("Abrir en el laboratorio")}
      </button>
      {failed && (
        <p className="text-[10px] text-down">
          {t("El navegador bloqueó el borrador. Descarga el JSON e impórtalo.")}
        </p>
      )}
    </div>
  );
}
