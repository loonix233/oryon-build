import { getPublicStrategy } from "@/lib/library/strategies";

/** Ficha pública en JSON para la app de escritorio. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const strategy = await getPublicStrategy(id);

  if (!strategy) {
    return Response.json(
      { ok: false, error: "La estrategia pública no existe." },
      { status: 404 },
    );
  }

  return Response.json(
    { ok: true, strategy },
    {
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    },
  );
}
