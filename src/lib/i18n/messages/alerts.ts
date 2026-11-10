/**
 * Traducciones de las alertas de precio por correo (TP/SL).
 *
 * Cada fila mantiene las seis versiones alineadas. El español es la fuente y la
 * versión vinculante.
 */
type AlertLocale = "en" | "pt" | "fr" | "de" | "it";
type AlertRow = readonly [string, string, string, string, string, string];

const ROWS: readonly AlertRow[] = [
  [
    "No se pudo crear la alerta.",
    "The alert could not be created.",
    "Não foi possível criar o aviso.",
    "Impossible de créer l'alerte.",
    "Die Warnung konnte nicht erstellt werden.",
    "Impossibile creare l'avviso.",
  ],
  [
    "Alerta creada.",
    "Alert created.",
    "Aviso criado.",
    "Alerte créée.",
    "Warnung erstellt.",
    "Avviso creato.",
  ],
  [
    "Tocó tu take profit.",
    "Hit your take profit.",
    "Tocou o teu take profit.",
    "A touché ton take profit.",
    "Hat dein Take Profit erreicht.",
    "Ha toccato il tuo take profit.",
  ],
  [
    "Tocó tu stop loss.",
    "Hit your stop loss.",
    "Tocou o teu stop loss.",
    "A touché ton stop loss.",
    "Hat dein Stop Loss erreicht.",
    "Ha toccato il tuo stop loss.",
  ],
  [
    "¿Eliminar esta alerta?",
    "Delete this alert?",
    "Eliminar este aviso?",
    "Supprimer cette alerte ?",
    "Diese Warnung löschen?",
    "Eliminare questo avviso?",
  ],
  [
    "Máx. 20 alertas por cuenta. El correo se usa solo para estos avisos.",
    "Max. 20 alerts per account. The email is only used for these alerts.",
    "Máx. 20 avisos por conta. O email só é usado para estes avisos.",
    "Max. 20 alertes par compte. L'e-mail ne sert qu'à ces alertes.",
    "Max. 20 Warnungen pro Konto. Die E-Mail wird nur für diese Warnungen verwendet.",
    "Max 20 avvisi per account. L'email viene usata solo per questi avvisi.",
  ],
  [
    "Correo de aviso",
    "Alert email",
    "Email de aviso",
    "E-mail d'alerte",
    "Benachrichtigungs-E-Mail",
    "Email di avviso",
  ],
  [
    "Guardando.",
    "Saving.",
    "A guardar.",
    "Enregistrement.",
    "Wird gespeichert.",
    "Salvataggio.",
  ],
  [
    "Enviando.",
    "Sending.",
    "A enviar.",
    "Envoi.",
    "Wird gesendet.",
    "Invio.",
  ],
  [
    "Probar correo",
    "Test email",
    "Testar email",
    "Tester l'e-mail",
    "E-Mail testen",
    "Prova email",
  ],
  [
    "Tus alertas",
    "Your alerts",
    "Os teus avisos",
    "Tes alertes",
    "Deine Warnungen",
    "I tuoi avvisi",
  ],
  [
    "Comprobando.",
    "Checking.",
    "A verificar.",
    "Vérification.",
    "Wird geprüft.",
    "Verifica.",
  ],
  [
    "Comprobar todas",
    "Check all",
    "Verificar todos",
    "Tout vérifier",
    "Alle prüfen",
    "Controlla tutti",
  ],
  [
    "Sin alertas todavía. Crea una para vigilar tu take profit o stop loss.",
    "No alerts yet. Create one to watch your take profit or stop loss.",
    "Ainda não há avisos. Cria um para vigiar o teu take profit ou stop loss.",
    "Aucune alerte pour l'instant. Crées-en une pour surveiller ton take profit ou stop loss.",
    "Noch keine Warnungen. Erstelle eine, um dein Take Profit oder Stop Loss zu überwachen.",
    "Non ci sono ancora avvisi. Creane uno per monitorare il tuo take profit o stop loss.",
  ],
  [
    "Disparada",
    "Triggered",
    "Disparado",
    "Déclenchée",
    "Ausgelöst",
    "Attivato",
  ],
  [
    "Pausada",
    "Paused",
    "Pausado",
    "En pause",
    "Pausiert",
    "In pausa",
  ],
  [
    "Activa",
    "Active",
    "Ativo",
    "Active",
    "Aktiv",
    "Attivo",
  ],
  [
    "Precio actual",
    "Current price",
    "Preço atual",
    "Prix actuel",
    "Aktueller Preis",
    "Prezzo attuale",
  ],
  [
    "Última comprobación",
    "Last check",
    "Última verificação",
    "Dernière vérification",
    "Letzte Prüfung",
    "Ultimo controllo",
  ],
  [
    "Te enviamos un correo cuando el precio alcanza tu take profit o tu stop loss. Se comprueba al pulsar «Comprobar ahora» o desde el cron.",
    "We email you when the price reaches your take profit or stop loss. It's checked when you press “Check now” or from the cron.",
    "Enviamos-te um email quando o preço atinge o teu take profit ou stop loss. É verificado ao premir «Verificar agora» ou a partir do cron.",
    "Nous t'envoyons un e-mail lorsque le prix atteint ton take profit ou ton stop loss. La vérification se fait en appuyant sur « Vérifier maintenant » ou depuis le cron.",
    "Wir senden dir eine E-Mail, wenn der Preis dein Take Profit oder Stop Loss erreicht. Geprüft wird beim Drücken von „Jetzt prüfen“ oder über den Cron.",
    "Ti inviamo un'email quando il prezzo raggiunge il tuo take profit o stop loss. Il controllo avviene premendo «Controlla ora» o dal cron.",
  ],
];

function build(): Record<AlertLocale, Record<string, string>> {
  const result = {
    en: {},
    pt: {},
    fr: {},
    de: {},
    it: {},
  } as Record<AlertLocale, Record<string, string>>;
  for (const [es, en, pt, fr, de, it] of ROWS) {
    result.en[es] = en;
    result.pt[es] = pt;
    result.fr[es] = fr;
    result.de[es] = de;
    result.it[es] = it;
  }
  return result;
}

export const ALERT_MESSAGES = build();
