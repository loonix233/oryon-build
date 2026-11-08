import { getApiUser, unauthorizedResponse } from "@/lib/auth/api";
import { getDashboardSnapshot } from "@/lib/dashboard/positions";

export async function GET(request: Request) {
  const user = await getApiUser();
  if (!user) return unauthorizedResponse();

  const { searchParams } = new URL(request.url);
  const magic = searchParams.get("magic")
    ? parseInt(searchParams.get("magic")!, 10)
    : undefined;
  const dailyLossLimit = searchParams.get("dailyLossLimit")
    ? parseFloat(searchParams.get("dailyLossLimit")!)
    : 3;

  try {
    const snapshot = await getDashboardSnapshot({
      magic: Number.isFinite(magic) ? magic : undefined,
      dailyLossLimitPct: Number.isFinite(dailyLossLimit)
        ? dailyLossLimit
        : 3,
    });

    return Response.json(snapshot);
  } catch (error) {
    console.error("[dashboard/positions] Error:", error);
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "No se pudo leer MetaTrader 5.",
      },
      { status: 500 },
    );
  }
}
