import { bridgeHealth } from "@/lib/live/bridge";

export async function GET() {
  try {
    const health = await bridgeHealth();
    return Response.json({ ok: true, health });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "No se pudo consultar el puente de MT5.",
      },
      { status: 503 },
    );
  }
}
