/**
 * Traducciones de la política de contraseñas.
 *
 * Cada fila mantiene las seis versiones alineadas. El español es la fuente y
 * la versión vinculante.
 */
type AuthPasswordLocale = "en" | "pt" | "fr" | "de" | "it";
type AuthPasswordRow = readonly [
  string,
  string,
  string,
  string,
  string,
  string,
];

const ROWS: readonly AuthPasswordRow[] = [
  [
    "Recomendado: 8 caracteres, una mayúscula, una minúscula y un número.",
    "Recommended: at least 8 characters, one uppercase letter, one lowercase letter and one number.",
    "Recomendado: 8 caracteres, uma maiúscula, uma minúscula e um número.",
    "Recommandé : 8 caractères, une majuscule, une minuscule et un chiffre.",
    "Empfohlen: mindestens 8 Zeichen, ein Großbuchstabe, ein Kleinbuchstabe und eine Ziffer.",
    "Consigliato: minimo 8 caratteri, una maiuscola, una minuscola e un numero.",
  ],
  [
    "Recomendado: 8 caracteres, una mayúscula, una minúscula y un número",
    "Recommended: at least 8 characters, one uppercase letter, one lowercase letter and one number",
    "Recomendado: 8 caracteres, uma maiúscula, uma minúscula e um número",
    "Recommandé : 8 caractères, une majuscule, une minuscule et un chiffre",
    "Empfohlen: mindestens 8 Zeichen, ein Großbuchstabe, ein Kleinbuchstabe und eine Ziffer",
    "Consigliato: minimo 8 caratteri, una maiuscola, una minuscola e un numero",
  ],
  [
    "Nueva contraseña (recomendado: 8 caracteres, una mayúscula, una minúscula y un número)",
    "New password (recommended: at least 8 characters, one uppercase letter, one lowercase letter and one number)",
    "Nova palavra-passe (recomendado: 8 caracteres, uma maiúscula, uma minúscula e um número)",
    "Nouveau mot de passe (recommandé : 8 caractères, une majuscule, une minuscule et un chiffre)",
    "Neues Passwort (empfohlen: mindestens 8 Zeichen, ein Großbuchstabe, ein Kleinbuchstabe und eine Ziffer)",
    "Nuova password (consigliato: minimo 8 caratteri, una maiuscola, una minuscola e un numero)",
  ],
  ["Al menos 8 caracteres", "At least 8 characters", "Pelo menos 8 caracteres", "Au moins 8 caractères", "Mindestens 8 Zeichen", "Almeno 8 caratteri"],
  ["Una mayúscula", "One uppercase letter", "Uma maiúscula", "Une majuscule", "Ein Großbuchstabe", "Una maiuscola"],
  ["Una minúscula", "One lowercase letter", "Uma minúscula", "Une minuscule", "Ein Kleinbuchstabe", "Una minuscola"],
  ["Un número", "One number", "Um número", "Un chiffre", "Eine Ziffer", "Un numero"],
  ["Contraseña fuerte", "Strong password", "Palavra-passe forte", "Mot de passe fort", "Starkes Passwort", "Password forte"],
  ["Contraseña débil", "Weak password", "Palavra-passe fraca", "Mot de passe faible", "Schwaches Passwort", "Password debole"],
  [
    "Le falta algún requisito. Si la usas igualmente, será más fácil de adivinar y la seguridad de tu cuenta pasa a depender de ti.",
    "It's missing a requirement. If you use it anyway, it will be easier to guess and your account's security is up to you.",
    "Falta-lhe algum requisito. Se a usares mesmo assim, será mais fácil de adivinhar e a segurança da tua conta passa a depender de ti.",
    "Il manque un critère. Si tu l'utilises quand même, il sera plus facile à deviner et la sécurité de ton compte dépendra de toi.",
    "Es fehlt eine Anforderung. Wenn du es trotzdem verwendest, ist es leichter zu erraten und die Sicherheit deines Kontos liegt bei dir.",
    "Manca un requisito. Se la usi comunque, sarà più facile da indovinare e la sicurezza del tuo account dipende da te.",
  ],
  [
    "Acepto el riesgo y entiendo que Oryon no se hace cargo de las consecuencias de usar una contraseña débil.",
    "I accept the risk and understand that Oryon is not responsible for the consequences of using a weak password.",
    "Aceito o risco e entendo que o Oryon não se responsabiliza pelas consequências de usar uma palavra-passe fraca.",
    "J'accepte le risque et comprends qu'Oryon n'est pas responsable des conséquences de l'utilisation d'un mot de passe faible.",
    "Ich akzeptiere das Risiko und verstehe, dass Oryon nicht für die Folgen eines schwachen Passworts haftet.",
    "Accetto il rischio e capisco che Oryon non è responsabile delle conseguenze dell'uso di una password debole.",
  ],
  [
    "Marca la casilla para usar una contraseña débil o elige una más fuerte.",
    "Tick the box to use a weak password or choose a stronger one.",
    "Marca a caixa para usar uma palavra-passe fraca ou escolhe uma mais forte.",
    "Coche la case pour utiliser un mot de passe faible ou choisis-en un plus fort.",
    "Setze das Häkchen, um ein schwaches Passwort zu verwenden, oder wähle ein stärkeres.",
    "Spunta la casella per usare una password debole o scegline una più forte.",
  ],
  [
    "La contraseña es débil: usa al menos 8 caracteres, una mayúscula, una minúscula y un número, o marca la casilla para usarla igualmente.",
    "The password is weak: use at least 8 characters, one uppercase letter, one lowercase letter and one number, or tick the box to use it anyway.",
    "A palavra-passe é fraca: usa pelo menos 8 caracteres, uma maiúscula, uma minúscula e um número, ou marca a caixa para a usar mesmo assim.",
    "Le mot de passe est faible : utilise au moins 8 caractères, une majuscule, une minuscule et un chiffre, ou coche la case pour l'utiliser quand même.",
    "Das Passwort ist schwach: Verwende mindestens 8 Zeichen, einen Großbuchstaben, einen Kleinbuchstaben und eine Ziffer, oder setze das Häkchen, um es trotzdem zu verwenden.",
    "La password è debole: usa almeno 8 caratteri, una maiuscola, una minuscola e un numero, oppure spunta la casella per usarla comunque.",
  ],
  [
    "Escribe una contraseña.",
    "Enter a password.",
    "Escreve uma palavra-passe.",
    "Saisis un mot de passe.",
    "Gib ein Passwort ein.",
    "Inserisci una password.",
  ],
];

function build(): Record<AuthPasswordLocale, Record<string, string>> {
  const result = {
    en: {},
    pt: {},
    fr: {},
    de: {},
    it: {},
  } as Record<AuthPasswordLocale, Record<string, string>>;
  for (const [es, en, pt, fr, de, it] of ROWS) {
    result.en[es] = en;
    result.pt[es] = pt;
    result.fr[es] = fr;
    result.de[es] = de;
    result.it[es] = it;
  }
  return result;
}

export const AUTH_PASSWORD_MESSAGES = build();
