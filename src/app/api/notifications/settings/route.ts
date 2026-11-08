import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { updateNotificationSettings } from "@/lib/notifications/settings";
import type { NotificationSettingsInput } from "@/lib/notifications/types";
import { notificationSettingsView } from "@/lib/notifications/view";

export async function GET() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  return Response.json({
    ok: true,
    ...(await notificationSettingsView(user.id)),
  });
}

export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "JSON no válido." }, { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json(
      { ok: false, error: "Ajustes no válidos." },
      { status: 400 },
    );
  }

  try {
    await updateNotificationSettings(user.id, body as NotificationSettingsInput);
    return Response.json({
      ok: true,
      message: "Avisos guardados.",
      ...(await notificationSettingsView(user.id)),
    });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : "No se pudieron guardar los avisos.",
      },
      { status: 400 },
    );
  }
}
