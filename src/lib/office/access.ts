import { timingSafeEqual } from "node:crypto";
import { getApiUser } from "@/lib/auth/api";

/**
 * Acceso a las rutas de la oficina.
 *
 * - En desarrollo se permite siempre (igual que el resto de la API).
 * - En producción: sesión válida o cabecera `x-oryon-office-token` si existe
 *   `ORYON_OFFICE_TOKEN`. Así el despliegue no queda como proxy abierto de IA.
 */
export async function authorizeOffice(request: Request): Promise<Response | null> {
  const token = process.env.ORYON_OFFICE_TOKEN?.trim();
  if (token) {
    const provided = request.headers.get("x-oryon-office-token")?.trim() ?? "";
    const given = Buffer.from(provided, "utf8");
    const expected = Buffer.from(token, "utf8");
    if (
      given.length === expected.length &&
      given.length > 0 &&
      timingSafeEqual(given, expected)
    ) {
      return null;
    }
  }

  const user = await getApiUser();
  if (user) return null;

  return Response.json(
    {
      ok: false,
      error:
        "Inicia sesión en Oryon para usar la oficina, o configura ORYON_OFFICE_TOKEN y envía la cabecera x-oryon-office-token.",
      code: "unauthorized",
    },
    { status: 401 },
  );
}
