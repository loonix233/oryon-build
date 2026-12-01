import { getVerifiedApiUser } from "@/lib/auth/api";
import { bridgeLogin } from "@/lib/live/bridge";
import { limitUserAction } from "@/lib/rate-limit";

/**
 * Cambia la cuenta del terminal de MetaTrader 5 que tiene abierto el usuario.
 *
 * La contraseña viaja al puente local y no se guarda en Oryon. El terminal
 * mantiene la sesión; Oryon solo pide el cambio y devuelve la cuenta resultante.
 */
export async function POST(request: Request) {
  const auth = await getVerifiedApiUser();
  if (!auth.ok) return auth.response;
  const user = auth.user;

  const limited = await limitUserAction(
    user.id,
    "mt5-login",
    6,
    10 * 60_000,
    "Demasiados intentos de cambio de cuenta. Espera unos minutos.",
  );
  if (limited) return limited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { ok: false, error: "El cuerpo de la petición no es JSON válido." },
      { status: 400 },
    );
  }

  const payload =
    body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const login = Number(payload.login);
  const password =
    typeof payload.password === "string" ? payload.password : "";
  const server =
    typeof payload.server === "string" ? payload.server.trim() : "";

  if (!Number.isInteger(login) || login <= 0 || !password || !server) {
    return Response.json(
      {
        ok: false,
        error: "Indica el número de cuenta, la contraseña y el servidor.",
      },
      { status: 422 },
    );
  }

  try {
    const result = await bridgeLogin({ login, password, server });
    return Response.json({
      ok: true,
      account: result.account,
      terminal: result.terminal,
    });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "No se pudo cambiar la cuenta de MetaTrader 5.",
      },
      { status: 502 },
    );
  }
}
