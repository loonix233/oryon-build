/**
 * Correo saliente gestionado por el servidor de Oryon.
 *
 * El español es la clave; el resto de idiomas se alinean por fila.
 */
type Locale = "en" | "pt" | "fr" | "de" | "it";
type Row = readonly [string, string, string, string, string, string];

const ROWS: readonly Row[] = [
  [
    "activo · servidor Oryon",
    "active · Oryon server",
    "ativo · servidor Oryon",
    "actif · serveur Oryon",
    "aktiv · Oryon-Server",
    "attivo · server Oryon",
  ],
  [
    "Los correos salen desde el servidor de Oryon con el remitente de la marca. No se usa tu cuenta personal.",
    "Emails are sent from the Oryon server with the brand sender. Your personal account is not used.",
    "Os e-mails saem do servidor da Oryon com o remetente da marca. A tua conta pessoal não é usada.",
    "Les e-mails partent du serveur Oryon avec l'expéditeur de la marque. Votre compte personnel n'est pas utilisé.",
    "E-Mails werden vom Oryon-Server mit dem Markenabsender gesendet. Dein persönliches Konto wird nicht verwendet.",
    "Le email partono dal server di Oryon con il mittente del marchio. Il tuo account personale non viene usato.",
  ],
  [
    "El correo de salida no está disponible. Empareja este PC con tu cuenta de Oryon para enviar correos.",
    "Outgoing email is not available. Pair this PC with your Oryon account to send emails.",
    "O e-mail de saída não está disponível. Emparelha este PC com a tua conta Oryon para enviar e-mails.",
    "L'e-mail sortant n'est pas disponible. Associez ce PC à votre compte Oryon pour envoyer des e-mails.",
    "Ausgehende E-Mails sind nicht verfügbar. Koppel diesen PC mit deinem Oryon-Konto, um E-Mails zu senden.",
    "L'email in uscita non è disponibile. Associa questo PC al tuo account Oryon per inviare email.",
  ],
  [
    "El formulario de contacto y los avisos de la cuenta salen desde el servidor de Oryon. No se guardan credenciales en este PC.",
    "Contact form messages and account notifications are sent from the Oryon server. No credentials are stored on this PC.",
    "O formulário de contacto e os avisos da conta saem do servidor da Oryon. Não são guardadas credenciais neste PC.",
    "Le formulaire de contact et les notifications du compte partent du serveur Oryon. Aucun identifiant n'est stocké sur ce PC.",
    "Kontaktformular und Kontobenachrichtigungen werden vom Oryon-Server gesendet. Auf diesem PC werden keine Zugangsdaten gespeichert.",
    "Il modulo di contatto e gli avvisi dell'account partono dal server di Oryon. Nessuna credenziale viene salvata su questo PC.",
  ],
];

function build(): Record<Locale, Record<string, string>> {
  const result = {
    en: {},
    pt: {},
    fr: {},
    de: {},
    it: {},
  } as Record<Locale, Record<string, string>>;
  for (const [es, en, pt, fr, de, it] of ROWS) {
    result.en[es] = en;
    result.pt[es] = pt;
    result.fr[es] = fr;
    result.de[es] = de;
    result.it[es] = it;
  }
  return result;
}

export const MAIL_OUTGOING_MESSAGES = build();
