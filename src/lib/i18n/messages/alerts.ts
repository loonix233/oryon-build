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
    "Te enviamos un correo cuando el precio alcanza tu take profit o tu stop loss. Las alertas se revisan solas cada minuto en la app (y con el cron en la web); «Comprobar ahora» solo fuerza una revisión.",
    "We email you when the price reaches your take profit or stop loss. Alerts are checked automatically every minute in the app (and by the cron on the web); “Check now” only forces one check.",
    "Enviamos-te um email quando o preço atinge o teu take profit ou stop loss. Os avisos são verificados automaticamente a cada minuto na app (e pelo cron na web); «Verificar agora» apenas força uma verificação.",
    "Nous t'envoyons un e-mail lorsque le prix atteint ton take profit ou ton stop loss. Les alertes sont vérifiées automatiquement chaque minute dans l'app (et par le cron sur le web) ; « Vérifier maintenant » force simplement une vérification.",
    "Wir senden dir eine E-Mail, wenn der Preis dein Take Profit oder Stop Loss erreicht. Die Warnungen werden in der App jede Minute automatisch geprüft (im Web durch den Cron); „Jetzt prüfen“ erzwingt nur eine Prüfung.",
    "Ti inviamo un'email quando il prezzo raggiunge il tuo take profit o stop loss. Gli avvisi vengono controllati automaticamente ogni minuto nell'app (e dal cron sul web); «Controlla ora» forza solo un controllo.",
  ],
  [
    "El correo no está configurado",
    "Email is not configured",
    "O email não está configurado",
    "L'e-mail n'est pas configuré",
    "E-Mail ist nicht eingerichtet",
    "L'email non è configurata",
  ],
  [
    "Sin un remitente Gmail o SMTP las alertas no pueden avisarte. Guárdalo en Cuenta → Correo y la siguiente comprobación ya enviará el aviso.",
    "Without a Gmail or SMTP sender the alerts can't notify you. Save it in Account → Email and the next check will send the notice.",
    "Sem um remetente Gmail ou SMTP os avisos não te podem notificar. Guarda-o em Conta → Email e a verificação seguinte já enviará o aviso.",
    "Sans expéditeur Gmail ou SMTP, les alertes ne peuvent pas te prévenir. Enregistre-le dans Compte → E-mail et la vérification suivante enverra l'avis.",
    "Ohne Gmail- oder SMTP-Absender können dich die Warnungen nicht benachrichtigen. Speichere ihn unter Konto → E-Mail, dann versendet die nächste Prüfung den Hinweis.",
    "Senza un mittente Gmail o SMTP gli avvisi non possono notificarti. Salvalo in Account → Email e il controllo successivo invierà l'avviso.",
  ],
  [
    "Configurar el correo",
    "Set up email",
    "Configurar o email",
    "Configurer l'e-mail",
    "E-Mail einrichten",
    "Configura l'email",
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
