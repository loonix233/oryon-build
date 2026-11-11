"use client";

import { useEffect } from "react";
import { CONSENT_KEY } from "@/lib/cookies/consent";

const BETA_MODE =
  /^(1|true|yes)$/i.test(process.env.NEXT_PUBLIC_BETA_MODE?.trim() ?? "");
const CLIENT = BETA_MODE
  ? ""
  : process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim() ?? "";
const SCRIPT_ID = "oryon-adsense";

interface Consent {
  ads: boolean;
}

function consentFromStorage(): Consent | null {
  try {
    const raw = window.localStorage.getItem(CONSENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ads?: unknown };
    return { ads: parsed.ads === true };
  } catch {
    return null;
  }
}

function gtag(...args: unknown[]) {
  const target = window as unknown as {
    dataLayer?: unknown[];
  };
  target.dataLayer = target.dataLayer ?? [];
  target.dataLayer.push(args);
}

function updateConsent(ads: boolean) {
  gtag("consent", "update", {
    ad_storage: ads ? "granted" : "denied",
    ad_user_data: ads ? "granted" : "denied",
    ad_personalization: ads ? "granted" : "denied",
    analytics_storage: "denied",
  });
}

function loadAdsense() {
  if (!CLIENT) return;
  if (document.getElementById(SCRIPT_ID)) return;
  const script = document.createElement("script");
  script.id = SCRIPT_ID;
  script.async = true;
  script.crossOrigin = "anonymous";
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(CLIENT)}`;
  document.head.appendChild(script);
}

/**
 * Carga AdSense solo si hay ID y el usuario ha aceptado anuncios.
 * Consent Mode v2 empieza en denegado; si se retira el consentimiento se
 * recarga la página para que no queden anuncios activos.
 */
export function GoogleAdsense() {
  useEffect(() => {
    if (!CLIENT) return;

    gtag("consent", "default", {
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      analytics_storage: "denied",
    });

    const apply = (consent: Consent | null) => {
      if (consent?.ads) {
        updateConsent(true);
        loadAdsense();
      } else {
        updateConsent(false);
      }
    };

    apply(consentFromStorage());

    const onChange = (event: Event) => {
      const detail = (event as CustomEvent<Consent>).detail;
      const wasLoaded = Boolean(document.getElementById(SCRIPT_ID));
      if (detail?.ads) {
        updateConsent(true);
        loadAdsense();
        return;
      }
      updateConsent(false);
      if (wasLoaded) {
        // Retirar el consentimiento debe detener los anuncios ya cargados.
        window.location.reload();
      }
    };
    window.addEventListener("oryon:consent-changed", onChange);
    return () => window.removeEventListener("oryon:consent-changed", onChange);
  }, []);

  return null;
}
