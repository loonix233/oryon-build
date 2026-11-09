import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import {
  checkCopyRisk,
  getCopyRiskSummary,
  resumeCopyRisk,
  updateCopyRiskSettings,
  type CopyRiskSettingsView,
} from "@/lib/copy/risk";

export async function GET() {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();
  return Response.json({ ok: true, risk: await getCopyRiskSummary(user.id) });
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

  const payload =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};

  try {
    if (payload.action === "check") {
      return Response.json({ ok: true, risk: await checkCopyRisk(user.id) });
    }
    if (payload.action === "resume") {
      return Response.json({ ok: true, risk: await resumeCopyRisk(user.id) });
    }

    const settings: Partial<CopyRiskSettingsView> = {};
    if (typeof payload.enabled === "boolean") settings.enabled = payload.enabled;
    if (typeof payload.autoPause === "boolean") {
      settings.autoPause = payload.autoPause;
    }
    if (typeof payload.maxBasketLossPct === "number") {
      settings.maxBasketLossPct = payload.maxBasketLossPct;
    }
    if (typeof payload.maxCorrelation === "number") {
      settings.maxCorrelation = payload.maxCorrelation;
    }
    if (typeof payload.windowDays === "number") {
      settings.windowDays = payload.windowDays;
    }

    const updated = await updateCopyRiskSettings(user.id, settings);
    return Response.json({
      ok: true,
      settings: updated,
      risk: await getCopyRiskSummary(user.id),
    });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "No se pudo calcular el riesgo de la cesta.",
      },
      { status: 400 },
    );
  }
}
