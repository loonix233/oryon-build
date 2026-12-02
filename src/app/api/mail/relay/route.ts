import { betaMode } from "@/lib/billing/plans";
import { getEffectivePlan } from "@/lib/billing/subscription";
import { isOperatorUser } from "@/lib/auth/operator";
import { prisma } from "@/lib/db";
import { sendEmail } from "@/lib/email/mailer";
import { isEmail, resolveMailConfig } from "@/lib/email/settings";
import { limitUserAction } from "@/lib/rate-limit";
import { authorizeRunner } from "@/lib/runner/auth";

/**
 * Envío de correo para la app de escritorio.
 *
 * La app no guarda claves de Resend ni la contraseña de nadie: manda el
 * mensaje aquí con el token del PC emparejado y el servidor lo entrega con el
 * remitente de Oryon. Así ningún correo sale de la cuenta personal del usuario.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

export async function POST(request: Request) {
  const auth = await authorizeRunner(request);
  if (!auth.ok) {
    return Response.json(
      { ok: false, error: auth.error },
      { status: auth.status },
    );
  }

  // Enviar correos desde la app es una función de los planes de pago. En beta
  // no hay forma de pagar, así que se deja abierto mientras dure la beta. El
  // operador de la instalación conserva el acceso para soporte y pruebas.
  if (!betaMode()) {
    const effective = await getEffectivePlan(auth.userId);
    if (effective.planId === "free") {
      const runner = await prisma.user.findUnique({
        where: { id: auth.userId },
        select: { id: true, email: true },
      });
      const operator = runner ? await isOperatorUser(runner) : false;
      if (!operator) {
        return Response.json(
          {
            ok: false,
            error:
              "El envío de correos desde la app es una función de los planes de pago. Mejora a Pro para recibir avisos y enviar mensajes desde el escritorio.",
          },
          { status: 402 },
        );
      }
    }
  }

  // Un PC doméstico puede generar avisos, pero no debe convertirse en un relay
  // de spam. El tope es por cuenta y día.
  const limited = await limitUserAction(
    auth.userId,
    "mail-relay",
    300,
    DAY_MS,
    "Se han enviado demasiados correos desde este PC. Inténtalo más tarde.",
  );
  if (limited) return limited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { ok: false, error: "JSON no válido." },
      { status: 400 },
    );
  }

  const payload = (body ?? {}) as {
    to?: unknown;
    subject?: unknown;
    text?: unknown;
    html?: unknown;
    replyTo?: unknown;
  };

  const to = text(payload.to, 200).trim();
  const subject = text(payload.subject, 200).trim();
  const plain = text(payload.text, 20_000);
  const html = text(payload.html, 60_000);
  const replyTo = text(payload.replyTo, 200).trim();

  if (!isEmail(to)) {
    return Response.json(
      { ok: false, error: "El destinatario no es un correo válido." },
      { status: 422 },
    );
  }
  if (!subject) {
    return Response.json(
      { ok: false, error: "Falta el asunto del correo." },
      { status: 422 },
    );
  }
  if (!plain && !html) {
    return Response.json(
      { ok: false, error: "El correo está vacío." },
      { status: 422 },
    );
  }
  if (replyTo && !isEmail(replyTo)) {
    return Response.json(
      { ok: false, error: "La dirección de respuesta no es válida." },
      { status: 422 },
    );
  }

  const config = await resolveMailConfig();
  if (config.provider === "none") {
    return Response.json(
      {
        ok: false,
        error:
          "El correo de Oryon no está configurado en el servidor. Revisa RESEND_API_KEY y ORYON_MAIL_FROM.",
      },
      { status: 503 },
    );
  }

  try {
    const escaped = plain
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
    const delivery = await sendEmail({
      to,
      subject,
      text: plain,
      html: html || `<p>${escaped.replace(/\n/g, "<br>")}</p>`,
      ...(replyTo ? { replyTo } : {}),
    });
    return Response.json({ ok: true, delivery });
  } catch (error) {
    console.error("[mail/relay]", error);
    return Response.json(
      {
        ok: false,
        error:
          "El servidor de correo no pudo entregar el mensaje. Inténtalo de nuevo en unos minutos.",
      },
      { status: 502 },
    );
  }
}
