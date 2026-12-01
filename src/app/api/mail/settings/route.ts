import { getApiUser, getVerifiedApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { isOperatorUser, OPERATOR_ONLY_ERROR } from "@/lib/auth/operator";
import {
  clearStoredMailSettings,
  isEmail,
  publicMailSettings,
  readStoredMailSettings,
  writeStoredMailSettings,
  type StoredMailSettings,
} from "@/lib/email/settings";
import { isDesktopRuntime } from "@/lib/runtime/desktop";
import { NextResponse } from "next/server";

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export async function GET() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();
  // El remitente del sistema es un dato del operador, no de cada usuario.
  if (!(await isOperatorUser(user))) {
    return NextResponse.json(
      { ok: false, error: OPERATOR_ONLY_ERROR },
      { status: 403 },
    );
  }

  return NextResponse.json({
    ok: true,
    settings: await publicMailSettings(),
  });
}

export async function POST(request: Request) {
  const auth = await getVerifiedApiUser();
  if (!auth.ok) return auth.response;
  if (!(await isOperatorUser(auth.user))) {
    return NextResponse.json(
      { ok: false, error: OPERATOR_ONLY_ERROR },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON no válido." }, { status: 400 });
  }

  const payload =
    body && typeof body === "object"
      ? (body as Record<string, unknown>)
      : ({} as Record<string, unknown>);

  const provider = text(payload.provider) || "gmail";

  if (provider === "none" || payload.clear === true) {
    try {
      await clearStoredMailSettings();
    } catch {
      return NextResponse.json(
        { error: "No se pudo borrar la configuración de correo." },
        { status: 500 },
      );
    }
    return NextResponse.json({
      ok: true,
      message: "Correo de salida desactivado.",
      settings: await publicMailSettings(),
    });
  }

  if (provider !== "gmail" && provider !== "smtp" && provider !== "resend") {
    return NextResponse.json(
      { error: "Elige un proveedor de correo válido." },
      { status: 400 },
    );
  }

  // En la app el correo se entrega por el servidor de Oryon con el token del
  // PC: no se guardan credenciales personales en el equipo.
  if (isDesktopRuntime()) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "En la app el correo se envía desde el servidor de Oryon. No hace falta configurar ninguna cuenta personal.",
      },
      { status: 400 },
    );
  }

  const current = await readStoredMailSettings();
  const recipient = text(payload.recipient);
  const from = text(payload.from);

  if (recipient && !isEmail(recipient)) {
    return NextResponse.json(
      { error: "El correo de destino no es válido." },
      { status: 400 },
    );
  }
  if (from.length > 160) {
    return NextResponse.json(
      { error: "El remitente visible es demasiado largo." },
      { status: 400 },
    );
  }

  const next: StoredMailSettings = {
    provider,
    recipient: recipient || undefined,
    from: from || undefined,
  };

  if (provider === "gmail") {
    const gmailUser = text(payload.gmailUser);
    const gmailAppPassword = text(payload.gmailAppPassword);

    if (!isEmail(gmailUser)) {
      return NextResponse.json(
        { error: "Escribe la dirección de Gmail desde la que se envía." },
        { status: 400 },
      );
    }
    if (!gmailAppPassword && !current.gmailAppPassword) {
      return NextResponse.json(
        {
          error:
            "Pega la contraseña de aplicación de Google (16 caracteres). No es tu contraseña normal.",
        },
        { status: 400 },
      );
    }

    next.gmailUser = gmailUser;
    if (gmailAppPassword) next.gmailAppPassword = gmailAppPassword;
  }

  if (provider === "smtp") {
    const smtpHost = text(payload.smtpHost);
    const smtpUser = text(payload.smtpUser);
    const smtpPass = text(payload.smtpPass);
    const smtpPort = Number(payload.smtpPort ?? 465);

    if (!smtpHost) {
      return NextResponse.json(
        { error: "Escribe el servidor SMTP." },
        { status: 400 },
      );
    }
    if (!smtpUser) {
      return NextResponse.json(
        { error: "Escribe el usuario SMTP." },
        { status: 400 },
      );
    }
    if (!smtpPass && !current.smtpPass) {
      return NextResponse.json(
        { error: "Escribe la contraseña SMTP." },
        { status: 400 },
      );
    }
    if (!Number.isFinite(smtpPort) || smtpPort < 1 || smtpPort > 65_535) {
      return NextResponse.json(
        { error: "El puerto SMTP no es válido." },
        { status: 400 },
      );
    }

    next.smtpHost = smtpHost;
    next.smtpPort = smtpPort;
    next.smtpSecure =
      payload.smtpSecure === undefined
        ? smtpPort === 465
        : payload.smtpSecure === true || payload.smtpSecure === "true";
    next.smtpUser = smtpUser;
    if (smtpPass) next.smtpPass = smtpPass;
  }

  if (provider === "resend") {
    const resendKey = text(payload.resendKey);
    if (!resendKey && !current.resendKey) {
      return NextResponse.json(
        { error: "Pega la clave de Resend." },
        { status: 400 },
      );
    }
    if (resendKey) next.resendKey = resendKey;
  }

  try {
    await writeStoredMailSettings(next);
  } catch {
    return NextResponse.json(
      {
        error:
          "No se pudo guardar en este servidor. Usa las variables de entorno GMAIL_USER y GMAIL_APP_PASSWORD.",
      },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    message: "Configuración guardada.",
    settings: await publicMailSettings(),
  });
}
