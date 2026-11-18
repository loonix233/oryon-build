import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";

/**
 * Página interna de errores del servidor (`/errores`). Solo la ve el operador.
 */
export const ERROR_MESSAGES: Record<Exclude<Locale, "es">, Dictionary> = {
  en: {
    "Errores del servidor": "Server errors",
    errores: "errors",
    "Cada fila agrupa el mismo fallo. Se guarda el mensaje sin rutas ni correos, la ruta que falló y cuántas veces ha ocurrido. El aviso por correo llega la primera vez.":
      "Each row groups the same failure. The message is stored without paths or emails, along with the route that failed and how many times it happened. The email alert arrives the first time.",
    resumen: "summary",
    tipos: "kinds",
    eventos: "events",
    "Sin errores registrados. Buena señal.":
      "No errors recorded. Good sign.",
    "última vez": "last seen",
    ruta: "route",
    mensaje: "message",
    veces: "times",
    "primera vez": "first seen",
  },
  pt: {
    "Errores del servidor": "Erros do servidor",
    errores: "erros",
    "Cada fila agrupa el mismo fallo. Se guarda el mensaje sin rutas ni correos, la ruta que falló y cuántas veces ha ocurrido. El aviso por correo llega la primera vez.":
      "Cada linha agrupa a mesma falha. A mensagem é guardada sem caminhos nem e-mails, junto com a rota que falhou e quantas vezes aconteceu. O aviso por e-mail chega na primeira vez.",
    resumen: "resumo",
    tipos: "tipos",
    eventos: "eventos",
    "Sin errores registrados. Buena señal.":
      "Sem erros registados. Bom sinal.",
    "última vez": "última vez",
    ruta: "rota",
    mensaje: "mensagem",
    veces: "vezes",
    "primera vez": "primeira vez",
  },
  fr: {
    "Errores del servidor": "Erreurs du serveur",
    errores: "erreurs",
    "Cada fila agrupa el mismo fallo. Se guarda el mensaje sin rutas ni correos, la ruta que falló y cuántas veces ha ocurrido. El aviso por correo llega la primera vez.":
      "Chaque ligne regroupe la même panne. Le message est enregistré sans chemins ni e-mails, avec la route concernée et le nombre d'occurrences. L'alerte par e-mail arrive la première fois.",
    resumen: "résumé",
    tipos: "types",
    eventos: "événements",
    "Sin errores registrados. Buena señal.":
      "Aucune erreur enregistrée. Bon signe.",
    "última vez": "dernière fois",
    ruta: "route",
    mensaje: "message",
    veces: "fois",
    "primera vez": "première fois",
  },
  de: {
    "Errores del servidor": "Serverfehler",
    errores: "Fehler",
    "Cada fila agrupa el mismo fallo. Se guarda el mensaje sin rutas ni correos, la ruta que falló y cuántas veces ha ocurrido. El aviso por correo llega la primera vez.":
      "Jede Zeile fasst denselben Fehler zusammen. Gespeichert werden die Meldung ohne Pfade oder E-Mails, die betroffene Route und die Anzahl. Die E-Mail-Warnung kommt beim ersten Mal.",
    resumen: "Übersicht",
    tipos: "Arten",
    eventos: "Ereignisse",
    "Sin errores registrados. Buena señal.":
      "Keine Fehler aufgezeichnet. Gutes Zeichen.",
    "última vez": "zuletzt",
    ruta: "Route",
    mensaje: "Meldung",
    veces: "Male",
    "primera vez": "zuerst",
  },
  it: {
    "Errores del servidor": "Errori del server",
    errores: "errori",
    "Cada fila agrupa el mismo fallo. Se guarda el mensaje sin rutas ni correos, la ruta que falló y cuántas veces ha ocurrido. El aviso por correo llega la primera vez.":
      "Ogni riga raggruppa lo stesso guasto. Vengono salvati il messaggio senza percorsi né email, la rotta che ha fallito e quante volte è successo. L'avviso via email arriva la prima volta.",
    resumen: "riepilogo",
    tipos: "tipi",
    eventos: "eventi",
    "Sin errores registrados. Buena señal.":
      "Nessun errore registrato. Buon segno.",
    "última vez": "ultima volta",
    ruta: "rotta",
    mensaje: "messaggio",
    veces: "volte",
    "primera vez": "prima volta",
  },
};
