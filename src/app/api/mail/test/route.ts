import { getVerifiedApiUser } from "@/lib/auth/api";
import { isOperatorUser, OPERATOR_ONLY_ERROR } from "@/lib/auth/operator";
import { sendEmail } from "@/lib/email/mailer";
import { isEmail, resolveMailConfig } from "@/lib/email/settings";
import { limitUserAction } from "@/lib/rate-limit";
import { isDesktopRuntime } from "@/lib/runtime/desktop";
import { NextResponse } from "next/server";

/**
 * Envía una prueba solo a la dirección de la propia cuenta y solo al operador.
 *
 * Antes se podía indicar cualquier destinatario, lo que convertía el correo
 * saliente de Oryon en un relay para spam o phishing y ponía en riesgo la
 * cuenta del proveedor. Además, como el remitente es del operador, un usuario
 * cualquiera no debe poder pedir correos desde esa cuenta.
 */
export async function POST() {
  const auth = await getVerifiedApiUser();
  if (!auth.ok) return auth.response;
  const user = auth.user;

  if (!(await isOperatorUser(user))) {
    return NextResponse.json(
      { ok: false, error: OPERATOR_ONLY_ERROR },
      { status: 403 },
    );
  }

  const limited = await limitUserAction(
    user.id,
    "mail-test",
    3,
    60 * 60_000,
    "Has enviado demasiados correos de prueba. Espera una hora.",
  );
  if (limited) return limited;

  const config = await resolveMailConfig();
  if (config.provider === "none") {
    return NextResponse.json(
      {
        ok: false,
        delivery: "outbox",
        error: isDesktopRuntime()
          ? "Empareja este PC con tu cuenta de Oryon para enviar correos."
          : "Primero guarda una cuenta de Gmail, un servidor SMTP o una clave de Resend.",
      },
      { status: 400 },
    );
  }

  const to = user.email;
  if (!isEmail(to)) {
    return NextResponse.json(
      { error: "El correo de prueba no es válido." },
      { status: 400 },
    );
  }

  try {
    const origin =
      config.source === "cloud"
        ? "servidor de Oryon"
        : `${config.provider} (${config.source})`;
    const delivery = await sendEmail({
      to,
      subject: "Prueba de correo de Oryon",
      text: [
        "Si lees esto, el correo de salida de Oryon está configurado correctamente.",
        "",
        `Enviado por: ${origin}`,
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
            Enviado por ${origin} · ${new Date().toISOString()}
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
    return NextResponse.json(
      {
        ok: false,
        error:
          "No se pudo enviar el correo de prueba. Revisa el remitente y la contraseña de aplicación.",
      },
      { status: 502 },
    );
  }
}
