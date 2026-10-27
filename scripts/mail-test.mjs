// Comprueba el envío real de correo con la configuración de `.env`.
// Uso: npm run mail:test            (envía a GMAIL_USER)
//      npm run mail:test -- otro@correo.com
import nodemailer from "nodemailer";

const user = process.env.GMAIL_USER?.trim();
const pass = process.env.GMAIL_APP_PASSWORD?.trim();

if (!user || !pass) {
  console.error(
    [
      "Falta configuración de Gmail.",
      "Añade a .env:",
      "  GMAIL_USER=tu.correo@gmail.com",
      "  GMAIL_APP_PASSWORD=contraseña de aplicación de 16 caracteres",
    ].join("\n"),
  );
  process.exit(1);
}

const to = process.argv[2] ?? user;
const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 465,
  secure: true,
  auth: { user, pass: pass.replace(/\s+/g, "") },
  connectionTimeout: 10_000,
  greetingTimeout: 10_000,
  socketTimeout: 20_000,
});

try {
  const info = await transporter.sendMail({
    from: process.env.ORYON_MAIL_FROM ?? user,
    to,
    subject: "Prueba de correo de Oryon",
    text: `Si lees esto, Oryon puede enviar correos reales a ${to}.`,
    html: `<p>Si lees esto, Oryon puede enviar correos reales a <strong>${to}</strong>.</p>`,
  });

  console.log(`Enviado a ${to} — ${info.messageId}`);
} catch (error) {
  console.error("No se pudo enviar:", error.message);
  process.exit(1);
}
