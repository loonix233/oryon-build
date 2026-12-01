/**
 * Traducciones del bloque de actualizaciones de la app de escritorio.
 *
 * Cada fila mantiene las seis versiones alineadas. El español es la fuente y la
 * versión vinculante.
 */
type UpdateLocale = "en" | "pt" | "fr" | "de" | "it";
type UpdateRow = readonly [string, string, string, string, string, string];

const ROWS: readonly UpdateRow[] = [
  [
    "Inicia sesión para descargar Oryon",
    "Sign in to download Oryon",
    "Inicia sessão para descarregar o Oryon",
    "Connectez-vous pour télécharger Oryon",
    "Melde dich an, um Oryon herunterzuladen",
    "Accedi per scaricare Oryon",
  ],
  [
    "Iniciar sesión",
    "Sign in",
    "Iniciar sessão",
    "Se connecter",
    "Anmelden",
    "Accedi",
  ],
  [
    "La app es gratuita con un límite diario. Entra con tu cuenta para descargar el instalador.",
    "The app is free with a daily limit. Sign in to download the installer.",
    "A app é gratuita com um limite diário. Entra com a tua conta para descarregar o instalador.",
    "L'application est gratuite avec une limite quotidienne. Connectez-vous pour télécharger l'installateur.",
    "Die App ist kostenlos mit einem Tageslimit. Melde dich an, um den Installer herunterzuladen.",
    "L'app è gratuita con un limite giornaliero. Accedi per scaricare l'installer.",
  ],
  [
    "La app es gratuita con un límite diario de 1 backtest y 1 llamada de IA. Se renueva cada día.",
    "The app is free with a daily limit of 1 backtest and 1 AI call. It resets every day.",
    "A app é gratuita com um limite diário de 1 backtest e 1 chamada de IA. Renova-se todos os dias.",
    "L'application est gratuite avec une limite quotidienne de 1 backtest et 1 appel d'IA. Elle se renouvelle chaque jour.",
    "Die App ist kostenlos mit einem Tageslimit von 1 Backtest und 1 KI-Aufruf. Es wird jeden Tag zurückgesetzt.",
    "L'app è gratuita con un limite giornaliero di 1 backtest e 1 chiamata IA. Si rinnova ogni giorno.",
  ],
  [
    "Actualizaciones",
    "Updates",
    "Atualizações",
    "Mises à jour",
    "Updates",
    "Aggiornamenti",
  ],
  [
    "Versión instalada",
    "Installed version",
    "Versão instalada",
    "Version installée",
    "Installierte Version",
    "Versione installata",
  ],
  [
    "Buscar actualizaciones",
    "Check for updates",
    "Procurar atualizações",
    "Rechercher des mises à jour",
    "Nach Updates suchen",
    "Cerca aggiornamenti",
  ],
  [
    "Comprobando…",
    "Checking…",
    "A verificar…",
    "Vérification…",
    "Wird geprüft…",
    "Verifica in corso…",
  ],
  [
    "Hay una versión nueva disponible.",
    "A new version is available.",
    "Há uma nova versão disponível.",
    "Une nouvelle version est disponible.",
    "Eine neue Version ist verfügbar.",
    "È disponibile una nuova versione.",
  ],
  [
    "Estás al día.",
    "You're up to date.",
    "Estás atualizado.",
    "Tu es à jour.",
    "Du bist auf dem neuesten Stand.",
    "Sei aggiornato.",
  ],
  [
    "Descargando la actualización…",
    "Downloading the update…",
    "A transferir a atualização…",
    "Téléchargement de la mise à jour…",
    "Update wird heruntergeladen…",
    "Download dell'aggiornamento…",
  ],
  [
    "Lista para instalar.",
    "Ready to install.",
    "Pronta a instalar.",
    "Prête à installer.",
    "Bereit zur Installation.",
    "Pronto per l'installazione.",
  ],
  [
    "Reiniciar e instalar",
    "Restart and install",
    "Reiniciar e instalar",
    "Redémarrer et installer",
    "Neu starten und installieren",
    "Riavvia e installa",
  ],
  [
    "Reiniciando…",
    "Restarting…",
    "A reiniciar…",
    "Redémarrage…",
    "Neustart…",
    "Riavvio…",
  ],
  [
    "No se pudo comprobar la actualización.",
    "Couldn't check for updates.",
    "Não foi possível verificar a atualização.",
    "Impossible de vérifier la mise à jour.",
    "Update konnte nicht geprüft werden.",
    "Impossibile verificare l'aggiornamento.",
  ],
  [
    "Se instalará al cerrar la app.",
    "It will install when you close the app.",
    "Será instalada ao fechar a app.",
    "Elle s'installera à la fermeture de l'app.",
    "Sie wird beim Schließen der App installiert.",
    "Verrà installata alla chiusura dell'app.",
  ],
  [
    "Última disponible",
    "Latest available",
    "Última disponível",
    "Dernière disponible",
    "Zuletzt verfügbar",
    "Ultima disponibile",
  ],
  [
    "La actualización automática solo está disponible en la app instalada de Windows.",
    "Automatic updates are only available in the installed Windows app.",
    "A atualização automática só está disponível na app instalada do Windows.",
    "La mise à jour automatique n'est disponible que dans l'application Windows installée.",
    "Automatische Updates sind nur in der installierten Windows-App verfügbar.",
    "L'aggiornamento automatico è disponibile solo nell'app Windows installata.",
  ],
  [
    "Reintentar",
    "Try again",
    "Tentar novamente",
    "Réessayer",
    "Erneut versuchen",
    "Riprova",
  ],
  [
    "última versión",
    "latest version",
    "última versão",
    "dernière version",
    "neueste Version",
    "ultima versione",
  ],
  [
    "Descarga directa desde Oryon, sin intermediarios.",
    "Direct download from Oryon, no middlemen.",
    "Descarga direta do Oryon, sem intermediários.",
    "Téléchargement direct depuis Oryon, sans intermédiaire.",
    "Direkter Download von Oryon, ohne Zwischenhändler.",
    "Download diretto da Oryon, senza intermediari.",
  ],
  [
    "Compara este valor con el que publicamos aquí antes de ejecutar el instalador.",
    "Compare this value with the one published here before running the installer.",
    "Compara este valor com o que publicamos aqui antes de executar o instalador.",
    "Compare cette valeur avec celle publiée ici avant d'exécuter l'installateur.",
    "Vergleiche diesen Wert mit dem hier veröffentlichten, bevor du den Installer ausführst.",
    "Confronta questo valore con quello pubblicato qui prima di eseguire l'installer.",
  ],
  [
    "En cuanto se publique un instalador con `npm run desktop:release`, esta página mostrará la versión y la descarga.",
    "As soon as an installer is published with `npm run desktop:release`, this page will show the version and the download.",
    "Assim que for publicado um instalador com `npm run desktop:release`, esta página mostrará a versão e a descarga.",
    "Dès qu'un installateur est publié avec `npm run desktop:release`, cette page affichera la version et le téléchargement.",
    "Sobald ein Installer mit `npm run desktop:release` veröffentlicht wird, zeigt diese Seite die Version und den Download.",
    "Appena viene pubblicato un installer con `npm run desktop:release`, questa pagina mostrerà la versione e il download.",
  ],
  [
    "Todavía no hay versiones anteriores.",
    "There are no earlier versions yet.",
    "Ainda não há versões anteriores.",
    "Il n'y a pas encore de versions précédentes.",
    "Es gibt noch keine früheren Versionen.",
    "Non ci sono ancora versioni precedenti.",
  ],
  [
    "Puedes usar el laboratorio en la web sin instalar nada. La app es para ejecutar en tu equipo y conectar con MT5.",
    "You can use the web lab without installing anything. The app is for running on your machine and connecting to MT5.",
    "Podes usar o laboratório na web sem instalar nada. A app é para executar no teu equipamento e ligar ao MT5.",
    "Tu peux utiliser le laboratoire web sans rien installer. L'app sert à exécuter sur ta machine et à te connecter à MT5.",
    "Du kannst das Web-Labor ohne Installation nutzen. Die App ist zum Ausführen auf deinem Rechner und für die Verbindung mit MT5.",
    "Puoi usare il laboratorio web senza installare nulla. L'app serve per eseguire sul tuo computer e collegarti a MT5.",
  ],
];

function build(): Record<UpdateLocale, Record<string, string>> {
  const result = {
    en: {},
    pt: {},
    fr: {},
    de: {},
    it: {},
  } as Record<UpdateLocale, Record<string, string>>;
  for (const [es, en, pt, fr, de, it] of ROWS) {
    result.en[es] = en;
    result.pt[es] = pt;
    result.fr[es] = fr;
    result.de[es] = de;
    result.it[es] = it;
  }
  return result;
}

export const DESKTOP_UPDATE_MESSAGES = build();
