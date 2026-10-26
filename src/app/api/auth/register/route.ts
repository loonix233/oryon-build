import { registerAccount } from "@/lib/auth/accounts";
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

  const payload = body as {
    email?: unknown;
    password?: unknown;
    name?: unknown;
  };

  try {
    const result = await registerAccount(payload);

    if (!result.ok) {
      return Response.json(
        { ok: false, error: result.error },
        { status: result.status },
      );
    }

    await createSession(result.user.id);

    return Response.json({ ok: true, user: result.user }, { status: 201 });
  } catch (error) {
    console.error("[auth/register]", error);
    return Response.json(
      { ok: false, error: "No se pudo crear la cuenta. Inténtalo de nuevo." },
      { status: 500 },
    );
  }
}
