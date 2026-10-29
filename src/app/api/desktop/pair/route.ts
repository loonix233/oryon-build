import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { nudgeRemoteRunner } from "@/lib/live/remote";
import {
  isPaired,
  readRunnerCredentials,
  writeRunnerCredentials,
} from "@/lib/runner/device";
import { isPairingCode, normalizePairingCode } from "@/lib/runner/pairing";

/**
 * Vincula este PC con la web.
 *
 * La app de escritorio pide el código en la web, lo recibe aquí y canjea ese
 * código por un token de ejecutor. El token se guarda en la carpeta de datos
 * del PC; la web solo conserva su hash.
 *
 * Solo existe en la app de escritorio: en Vercel esta ruta responde 404.
 */
function isDesktop(request: Request): boolean {
  if (process.env.ORYON_DESKTOP_AUTOLOGIN !== "true") return false;
  const host = request.headers.get("host") ?? "";
  return /^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(host);
}

function notDesktop(): Response {
  return Response.json(
    { ok: false, error: "Esta ruta solo existe en la app de escritorio." },
    { status: 404 },
  );
}

export async function GET(request: Request) {
  if (!isDesktop(request)) return notDesktop();

  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const credentials = await readRunnerCredentials();
  return Response.json({
    ok: true,
    paired: isPaired(credentials),
    url: credentials.url,
  });
}

export async function POST(request: Request) {
  if (!isDesktop(request)) return notDesktop();

  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { ok: false, error: "JSON no válido." },
      { status: 400 },
    );
  }

  const raw =
    typeof (body as { code?: unknown }).code === "string"
      ? (body as { code: string }).code
      : "";
  const code = normalizePairingCode(raw);

  if (!isPairingCode(code)) {
    return Response.json(
      { ok: false, error: "Escribe el código de 8 caracteres que muestra la web." },
      { status: 400 },
    );
  }

  const credentials = await readRunnerCredentials();

  let response: Response;
  try {
    response = await fetch(`${credentials.url}/api/runner/pair/redeem`, {
      method: "POST",
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, host: process.env.COMPUTERNAME ?? "PC" }),
    });
  } catch {
    return Response.json(
      {
        ok: false,
        error: `No se pudo contactar con ${credentials.url}. Comprueba la conexión.`,
      },
      { status: 502 },
    );
  }

  const payload = (await response.json().catch(() => null)) as {
    ok?: boolean;
    error?: string;
    token?: unknown;
  } | null;

  if (
    !response.ok ||
    !payload?.ok ||
    typeof payload.token !== "string" ||
    payload.token.length < 24
  ) {
    return Response.json(
      {
        ok: false,
        error:
          payload?.error ??
          `La web respondió HTTP ${response.status}. Inténtalo otra vez.`,
      },
      { status: 400 },
    );
  }

  await writeRunnerCredentials({
    url: credentials.url,
    token: payload.token,
  });

  // Que la web vea el PC conectado sin esperar al siguiente ciclo.
  nudgeRemoteRunner();

  return Response.json({ ok: true, url: credentials.url });
}

export const maxDuration = 30;
