"use client";

import Link from "next/link";
import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useT } from "@/components/I18nProvider";

/**
 * Consentimiento único para todos los planes.
 *
 * Antes cada tarjeta tenía su propia casilla de términos; con tres planes de
 * pago se repetía tres veces. Ahora hay una sola casilla encima de la rejilla
 * y los botones de pago se activan cuando está marcada.
 */
interface PricingConsentValue {
  accepted: boolean;
  setAccepted: (value: boolean) => void;
}

const PricingConsentContext = createContext<PricingConsentValue | null>(null);

export function PricingConsentProvider({ children }: { children: ReactNode }) {
  const [accepted, setAccepted] = useState(false);
  const value = useMemo(() => ({ accepted, setAccepted }), [accepted]);

  return (
    <PricingConsentContext.Provider value={value}>
      {children}
    </PricingConsentContext.Provider>
  );
}

export function usePricingConsent(): PricingConsentValue {
  const value = useContext(PricingConsentContext);
  if (!value) {
    throw new Error(
      "usePricingConsent debe usarse dentro de PricingConsentProvider.",
    );
  }
  return value;
}

export function PricingConsentCheckbox() {
  const t = useT();
  const { accepted, setAccepted } = usePricingConsent();

  return (
    <div className="mx-auto mt-6 max-w-3xl rounded-xl border border-line bg-surface px-4 py-3">
      <label className="flex cursor-pointer items-start gap-2.5 text-[11px] leading-relaxed text-muted">
        <input
          type="checkbox"
          checked={accepted}
          onChange={(event) => setAccepted(event.target.checked)}
          className="mt-0.5 shrink-0"
        />
        <span>
          {t("Acepto los")}{" "}
          <Link href="/legal/terminos" className="text-accent hover:underline">
            {t("términos")}
          </Link>{" "}
          {t("y la")}{" "}
          <Link
            href="/legal/privacidad"
            className="text-accent hover:underline"
          >
            {t("política de privacidad")}
          </Link>
          .{" "}
          {t(
            "Solicito el acceso inmediato y entiendo que, al empezar, pierdo el desistimiento de 14 días cuando la ley lo permita.",
          )}{" "}
          <Link
            href="/legal/reembolsos"
            className="text-accent hover:underline"
          >
            {t("Más información")}
          </Link>
          .
        </span>
      </label>
    </div>
  );
}
