import {
  listPublicStrategies,
  type LibrarySort,
} from "@/lib/library/strategies";

const SORTS: readonly LibrarySort[] = [
  "ranking",
  "recent",
  "return",
  "drawdown",
  "clones",
];

function text(value: string | null): string {
  return value?.trim() ?? "";
}

/**
 * Catálogo público en JSON.
 *
 * Lo usa la app de escritorio para mostrar la biblioteca pública, que vive en
 * la web. No expone datos privados: solo estrategias ya publicadas.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const sort = text(searchParams.get("sort"));
  const limitRaw = Number(searchParams.get("limit"));
  const limit = Number.isFinite(limitRaw)
    ? Math.min(Math.max(Math.trunc(limitRaw), 1), 200)
    : 60;

  const strategies = await listPublicStrategies({
    query: text(searchParams.get("q")),
    market: text(searchParams.get("market")),
    timeframe: text(searchParams.get("timeframe")),
    tag: text(searchParams.get("tag")),
    authorId: text(searchParams.get("authorId")) || undefined,
    sort: SORTS.includes(sort as LibrarySort)
      ? (sort as LibrarySort)
      : "ranking",
    limit,
  });

  return Response.json(
    { ok: true, strategies },
    {
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    },
  );
}
