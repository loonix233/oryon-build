// Comprueba el envío real de correo con la configuración de `.env`.
// Uso: npm run mail:test -- destino@correo.com
import nodemailer from "nodemailer";

const to =
  process.argv[2] ?? process.env.GMAIL_USER?.trim() ?? process.env.ORYON_TEST_EMAIL?.trim();

if (!to) {
  console.error(
    "Indica el destino: npm run mail:test -- tu@correo.com",
  );
  process.exit(1);
}

const subject = "Prueba de correo de Oryon";
const text = `Si lees esto, Oryon puede enviar correos reales a ${to}.`;
const html = `<p>Si lees esto, Oryon puede enviar correos reales a <strong>${to}</strong>.</p>`;

const gmailUser = process.env.GMAIL_USER?.trim();
const gmailPass = process.env.GMAIL_APP_PASSWORD?.trim();
const resendKey = process.env.RESEND_API_KEY?.trim();
const smtpHost = process.env.ORYON_SMTP_HOST?.trim();
const smtpUser = process.env.ORYON_SMTP_USER?.trim();
const smtpPass = process.env.ORYON_SMTP_PASS?.trim();

try {
  if (gmailUser && gmailPass) {
    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user: gmailUser, pass: gmailPass.replace(/\s+/g, "") },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });

    const info = await transporter.sendMail({
      from: process.env.ORYON_MAIL_FROM ?? gmailUser,
      to,
      subject,
      text,
      html,
    });

    console.log(`Enviado por Gmail a ${to} — ${info.messageId}`);
  } else if (smtpHost && smtpUser && smtpPass) {
    const port = Number(process.env.ORYON_SMTP_PORT ?? 465);
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port,
      secure: process.env.ORYON_SMTP_SECURE
        ? process.env.ORYON_SMTP_SECURE === "true"
        : port === 465,
      auth: { user: smtpUser, pass: smtpPass },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });

    const info = await transporter.sendMail({
      from: process.env.ORYON_MAIL_FROM ?? smtpUser,
      to,
      subject,
      text,
      html,
    });

    console.log(`Enviado por SMTP a ${to} — ${info.messageId}`);
  } else if (resendKey) {
    const from = process.env.ORYON_MAIL_FROM ?? "Oryon <onboarding@resend.dev>";
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: [to], subject, text, html }),
    });

    const data = await response.json().catch(() => null);
    if (!response.ok) {
      console.error(
        `Resend respondió ${response.status}:`,
        data?.message ?? data ?? "",
      );
      process.exit(1);
    }

    console.log(`Enviado por Resend a ${to} — ${data?.id ?? "ok"}`);
  } else {
    console.error(
      [
        "Falta configuración de correo.",
        "Añade a .env una de estas opciones:",
        "  RESEND_API_KEY=re_...",
        "  GMAIL_USER=... y GMAIL_APP_PASSWORD=...",
        "  ORYON_SMTP_HOST=... / _USER=... / _PASS=...",
      ].join("\n"),
    );
    process.exit(1);
  }
} catch (error) {
  console.error("No se pudo enviar:", error.message);
  process.exit(1);
}
