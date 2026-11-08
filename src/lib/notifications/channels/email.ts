import { prisma } from "@/lib/db";
import { sendEmail } from "@/lib/email/mailer";
import { resolveMailConfig } from "@/lib/email/settings";
import type {
  NotificationChannelResult,
  NotificationEvent,
} from "@/lib/notifications/types";

function appBaseUrl(): string {
  const configured = process.env.ORYON_APP_URL?.replace(/\/$/, "");
  if (configured) return configured;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return `http://localhost:${process.env.PORT || 3000}`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function sendEmailNotification(
  userId: string,
  to: string,
  event: NotificationEvent,
): Promise<NotificationChannelResult> {
  const config = await resolveMailConfig();
  if (config.provider === "none") {
    return {
      channel: "email",
      ok: false,
      error: "El correo de salida no está configurado.",
    };
  }

  let recipient = to.trim();
  if (!recipient) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });
    recipient = user?.email ?? "";
  }
  if (!recipient) {
    return { channel: "email", ok: false, error: "No hay correo de destino." };
  }

  const link = event.url ? `${appBaseUrl()}${event.url}` : "";
  try {
    await sendEmail({
      to: recipient,
      subject: `[Oryon] ${event.title}`,
      text: [event.title, "", event.body, link ? `\nAbrir: ${link}` : ""]
        .filter(Boolean)
        .join("\n"),
      html: `
        <div style="font-family:Georgia,'Times New Roman',serif;max-width:560px;color:#17150f">
          <p style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:10px;letter-spacing:.22em;text-transform:uppercase;color:#8a6a2f;margin:0 0 10px">
            aviso de Oryon
          </p>
          <h2 style="font-size:22px;margin:0 0 12px">${escapeHtml(event.title)}</h2>
          <p style="font-size:14px;line-height:1.75;white-space:pre-line">${escapeHtml(event.body)}</p>
          ${
            link
              ? `<p style="margin-top:18px"><a href="${escapeHtml(link)}" style="color:#8a6a2f">Abrir en Oryon</a></p>`
              : ""
          }
          <p style="font-size:11px;color:#6b665c;margin-top:22px">
            Aviso automático de Oryon. Puedes cambiar qué recibes en Cuenta → Avisos.
          </p>
        </div>
      `.trim(),
    });
    return { channel: "email", ok: true };
  } catch (error) {
    return {
      channel: "email",
      ok: false,
      error: error instanceof Error ? error.message.slice(0, 300) : "Error de correo.",
    };
  }
}
