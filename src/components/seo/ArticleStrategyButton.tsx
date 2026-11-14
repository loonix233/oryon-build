"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/I18nProvider";
import { saveLabDraft } from "@/lib/strategy/draft";
import type { Strategy } from "@/lib/strategy/schema";

/** Guarda la estrategia del artículo como borrador y abre el laboratorio. */
export function ArticleStrategyButton({ strategy }: { strategy: Strategy }) {
  const t = useT();
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  return (
    <div className="flex flex-col items-start gap-1.5">
      <button
        type="button"
        onClick={() => {
          if (!saveLabDraft(strategy)) {
            setFailed(true);
            return;
          }
          router.push("/lab");
        }}
        className="rounded-full bg-accent px-5 py-2 text-[12px] font-medium text-paper transition hover:bg-accent/90"
      >
        {t("Crear esta estrategia en el laboratorio")}
      </button>
      {failed ? (
        <p className="text-[10px] leading-relaxed text-down">
          {t(
            "El navegador bloqueó el borrador. Descarga el JSON e impórtalo.",
          )}
        </p>
      ) : null}
    </div>
  );
}
