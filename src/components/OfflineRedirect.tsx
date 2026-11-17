"use client";

import { useEffect } from "react";

/**
 * En redes que bloquean `oryonai.es`, el alias de Vercel sí suele estar
 * permitido. La página offline redirige allí automáticamente para no obligar
 * al usuario a pulsar un botón.
 */
export function OfflineRedirect() {
  useEffect(() => {
    const host = window.location.hostname.toLowerCase();
    if (host === "oryonai.es" || host === "www.oryonai.es") {
      window.location.replace("https://oryon-six.vercel.app/");
    }
  }, []);

  return null;
}
