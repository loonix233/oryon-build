import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { saveRun } from "@/lib/persistence/mutations";

export async function POST(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON no válido." }, { status: 400 });
  }

  const payload = body as Record<string, unknown>;

  if (typeof payload.versionId !== "string") {
    return Response.json({ error: "Falta versionId." }, { status: 400 });
  }

  const result = await saveRun(user.id, {
    versionId: payload.versionId,
    metrics: payload.metrics,
    equityCurve: payload.equityCurve,
    dataSource: typeof payload.dataSource === "string" ? payload.dataSource : "",
    provider: typeof payload.provider === "string" ? payload.provider : "",
    symbol: typeof payload.symbol === "string" ? payload.symbol : "",
    timeframe: typeof payload.timeframe === "string" ? payload.timeframe : "",
    bars: Number(payload.bars) || 0,
    datasetId:
      typeof payload.datasetId === "string" ? payload.datasetId : null,
  });

  return Response.json(result, { status: result.ok ? 200 : 400 });
}
