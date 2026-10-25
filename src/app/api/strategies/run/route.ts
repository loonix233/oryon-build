import { saveRun } from "@/lib/persistence/mutations";

export async function POST(request: Request) {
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

  const result = await saveRun({
    versionId: payload.versionId,
    metrics: payload.metrics,
    equityCurve: payload.equityCurve,
    dataSource: typeof payload.dataSource === "string" ? payload.dataSource : "",
    provider: typeof payload.provider === "string" ? payload.provider : "",
    symbol: typeof payload.symbol === "string" ? payload.symbol : "",
    timeframe: typeof payload.timeframe === "string" ? payload.timeframe : "",
    bars: Number(payload.bars) || 0,
    startedAt: Number(payload.startedAt) || 0,
    finishedAt: Number(payload.finishedAt) || 0,
  });

  return Response.json(result, { status: result.ok ? 200 : 400 });
}
