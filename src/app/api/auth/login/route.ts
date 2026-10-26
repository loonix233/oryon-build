import { authenticateAccount } from "@/lib/auth/accounts";
import { createSession } from "@/lib/auth/session";

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { ok: false, error: "JSON no válido." },
      { status: 400 },
    );
  }

  const payload = body as { email?: unknown; password?: unknown };

  try {
    const result = await authenticateAccount(payload);

    if (!result.ok) {
      return Response.json(
        { ok: false, error: result.error },
        { status: result.status },
      );
    }

    await createSession(result.user.id);

    return Response.json({ ok: true, user: result.user });
  } catch (error) {
    console.error("[auth/login]", error);
    return Response.json(
      { ok: false, error: "No se pudo iniciar sesión. Inténtalo de nuevo." },
      { status: 500 },
    );
  }
}
