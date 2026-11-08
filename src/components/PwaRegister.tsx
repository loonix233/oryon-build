"use client";

import { useEffect } from "react";

/**
 * Registra el service worker de la PWA solo en producción. En desarrollo
 * estorbaría al HMR, así que se queda apagado.
 */
export function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    const register = () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Si el navegador lo bloquea, la app sigue funcionando sin offline.
      });
    };

    if (document.readyState === "complete") {
      register();
      return;
    }

    window.addEventListener("load", register);
    return () => window.removeEventListener("load", register);
  }, []);

  return null;
}
