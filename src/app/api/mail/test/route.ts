import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { sendEmail } from "@/lib/email/mailer";
import { isEmail, resolveMailConfig } from "@/lib/email/settings";
import { limitUserAction } from "@/lib/rate-limit";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const limited = await limitUserAction(
    user.id,
    "mail-test",
    3,
    60 * 60_000,
    "Has enviado demasiados correos de prueba. Espera una hora.",
  );
  if (limited) return limited;

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const payload =
    body && typeof body === "object"
      ? (body as Record<string, unknown>)
      : ({} as Record<string, unknown>);

  const config = await resolveMailConfig();
  if (config.provider === "none") {
    return NextResponse.json(
      {
        ok: false,
        delivery: "outbox",
        error:
          "Primero guarda una cuenta de Gmail, un servidor SMTP o una clave de Resend.",
      },
      { status: 400 },
    );
  }

  const to =
    (typeof payload.to === "string" ? payload.to.trim() : "") ||
    config.recipient;
  if (!isEmail(to)) {
    return NextResponse.json(
      { error: "El correo de prueba no es válido." },
      { status: 400 },
    );
  }

  try {
    const delivery = await sendEmail({
      to,
      subject: "Prueba de correo de Oryon",
      text: [
        "Si lees esto, el correo de salida de Oryon está configurado correctamente.",
        "",
        `Enviado por: ${config.provider} (${config.source})`,
        `Fecha: ${new Date().toISOString()}`,
      ].join("\n"),
      html: `
        <div style="font-family:Georgia,'Times New Roman',serif;max-width:560px;color:#17150f">
          <p style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:10px;letter-spacing:.22em;text-transform:uppercase;color:#8a6a2f;margin:0 0 10px">
            prueba de correo
          </p>
          <h2 style="font-size:22px;margin:0 0 14px">Todo listo</h2>
          <p style="font-size:14px;line-height:1.75">
            Si lees esto, el correo de salida de Oryon está configurado correctamente.
          </p>
          <p style="font-size:12px;color:#6b665c">
            Enviado por ${config.provider} (${config.source}) · ${new Date().toISOString()}
          </p>
        </div>
      `.trim(),
    });

    return NextResponse.json({
      ok: true,
      delivery,
      message:
        delivery === "outbox"
          ? "El correo se ha guardado en el buzón local, no se ha enviado."
          : `Correo de prueba enviado a ${to}.`,
    });
  } catch (error) {
    console.error("[mail/test]", error);
    const detail =
      error instanceof Error ? error.message.slice(0, 300) : "Error desconocido";
    return NextResponse.json(
      {
        ok: false,
        error: `No se pudo enviar el correo de prueba: ${detail}`,
      },
      { status: 502 },
    );
  }
}
