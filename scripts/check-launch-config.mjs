/**
 * Comprueba qué falta para abrir Oryon al público y cobrar.
 * No imprime secretos: solo si están definidos.
 */
const groups = [
  {
    name: "Datos legales",
    vars: [
      ["ORYON_LEGAL_NAME", "Nombre legal o razón social"],
      ["ORYON_LEGAL_ADDRESS", "Dirección fiscal o de notificaciones"],
      ["ORYON_LEGAL_EMAIL", "Correo legal"],
      ["ORYON_LEGAL_VAT_ID", "NIF/VAT"],
      ["ORYON_LEGAL_COUNTRY", "País"],
      ["ORYON_LEGAL_JURISDICTION", "Jurisdicción"],
    ],
  },
  {
    name: "Dominio y aplicación",
    vars: [
      ["ORYON_APP_URL", "URL pública (https://...)"],
      ["NEXT_PUBLIC_APP_URL", "URL pública para el cliente (alternativa)"],
    ],
  },
  {
    name: "Stripe",
    vars: [
      ["STRIPE_SECRET_KEY", "Clave secreta"],
      ["STRIPE_WEBHOOK_SECRET", "Secreto del webhook"],
      ["STRIPE_PRICE_PRO_MONTHLY", "Precio Pro mensual"],
      ["STRIPE_PRICE_PRO_FOUNDER", "Precio Pro fundador"],
      ["STRIPE_PRICE_TEAM_MONTHLY", "Precio Team mensual"],
      ["STRIPE_PRICE_TEAM_FOUNDER", "Precio Team fundador"],
    ],
  },
  {
    name: "AdSense",
    vars: [["NEXT_PUBLIC_ADSENSE_CLIENT", "ID ca-pub-..."]],
  },
  {
    name: "Crash reporting",
    vars: [["ORYON_CRASH_SUBMIT_URL", "DSN/endpoint de Sentry o GlitchTip"]],
  },
  {
    name: "Firma del instalador",
    vars: [
      ["CSC_LINK", "Certificado .pfx o URL"],
      ["CSC_KEY_PASSWORD", "Contraseña del certificado"],
    ],
  },
];

const beta = /^(1|true|yes)$/i.test(
  process.env.ORYON_BETA_MODE?.trim() ?? "",
);
if (beta) {
  console.log(
    "MODO BETA GRATUITA: Stripe y AdSense bloqueados intencionadamente.",
  );
}

let missing = 0;
for (const group of groups) {
  console.log(`\n${group.name}`);
  const lockedByBeta =
    beta && (group.name === "Stripe" || group.name === "AdSense");
  for (const [name, label] of group.vars) {
    const present = Boolean(process.env[name]?.trim());
    if (!present && !lockedByBeta) missing += 1;
    console.log(
      `  ${lockedByBeta ? "BETA" : present ? "OK  " : "FALTA"} ${label} (${name})`,
    );
  }
}

console.log("");
if (missing === 0) {
  console.log("Todo lo comprobable está configurado.");
} else {
  console.log(`${missing} variable(s) pendientes.`);
  console.log(
    "Las cuentas, el alta fiscal, el dominio y el certificado se crean fuera de Oryon.",
  );
}
