/**
 * Lector del listado público de señales de MQL5.
 *
 * MQL5 no ofrece API para su servicio de señales, pero el listado es público y
 * su `robots.txt` permite recorrerlo. Leemos la tabla una vez y guardamos una
 * copia local: así la app no depende de la web en cada visita y se puede
 * puntuar con calma.
 *
 * No se descargan operaciones ni datos privados: solo las columnas agregadas
 * que MQL5 publica para cualquiera (crecimiento, drawdown, semanas, etc.).
 */

export interface ParsedSignal {
  id: string;
  name: string;
  author: string;
  url: string;
  priceUsd: number;
  growthPct: number;
  monthlyPct: number;
  subscribers: number;
  fundsUsd: number;
  balanceUsd: number;
  weeks: number;
  expertsPct: number;
  trades: number;
  winPct: number;
  activityPct: number;
  profitFactor: number;
  payoffUsd: number;
  drawdownPct: number;
  leverage: string;
  realAccount: boolean;
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  quot: '"',
  apos: "'",
  lt: "<",
  gt: ">",
  nbsp: " ",
};

export function decodeEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec: string) =>
      String.fromCodePoint(Number.parseInt(dec, 10)),
    )
    .replace(/&([a-z]+);/gi, (match, name: string) => {
      return ENTITIES[name.toLowerCase()] ?? match;
    });
}

/** "16 916%" → 16916; "2,5" → 2.5; "—" → 0. */
export function parseNumber(raw: string | undefined | null): number {
  if (!raw) return 0;
  const cleaned = decodeEntities(raw)
    .replace(/<[^>]+>/g, " ")
    .replace(/[\u00a0\u202f\s]/g, "")
    .replace(/%/g, "")
    .replace(",", ".");
  const match = cleaned.match(/-?\d+(?:\.\d+)?/);
  return match ? Number.parseFloat(match[0]) : 0;
}

/** "1.2K" → 1200; "72K" → 72000; "452K USD" → 452000. */
export function parseMoney(raw: string | undefined | null): number {
  if (!raw) return 0;
  const cleaned = decodeEntities(raw)
    .replace(/<[^>]+>/g, " ")
    .replace(/[\u00a0\u202f]/g, " ")
    .trim();
  const match = cleaned.match(/(-?\d+(?:[.,]\d+)?)\s*([KkMm])?/);
  if (!match) return 0;
  const value = Number.parseFloat(match[1].replace(",", "."));
  const suffix = (match[2] ?? "").toLowerCase();
  if (suffix === "k") return value * 1_000;
  if (suffix === "m") return value * 1_000_000;
  return value;
}

function column(block: string, name: string): string {
  const match = block.match(
    new RegExp(`class="col-${name}[^"]*"[^>]*>([\\s\\S]*?)</div>`, "i"),
  );
  return match?.[1] ?? "";
}

export function parseSignalsPage(html: string): ParsedSignal[] {
  const blocks = html.split('<div class="row signal">').slice(1);
  const signals: ParsedSignal[] = [];

  for (const block of blocks) {
    const id = block.match(/\/signals\/(\d+)/)?.[1];
    if (!id) continue;

    const name = decodeEntities(
      block.match(/<span class="name">([\s\S]*?)<\/span>/)?.[1] ?? "",
    ).trim();
    if (!name) continue;

    const title = decodeEntities(
      block.match(/class="signal-avatar"[\s\S]*?title="([^"]*)"/)?.[1] ?? "",
    );
    const author = title
      .replace(/^.*?['\u2019]\s*(?:de|by)\s*/i, "")
      .replace(/['\u2019].*$/, "")
      .trim();

    const monthlyMatch = block.match(
      /Beneficio al mes:\s*(-?\d+(?:[.,]\d+)?)\s*%/i,
    );

    signals.push({
      id,
      name,
      author,
      url: `https://www.mql5.com/es/signals/${id}`,
      priceUsd: parseMoney(column(block, "price")),
      growthPct: parseNumber(column(block, "growth")),
      monthlyPct: monthlyMatch
        ? Number.parseFloat(monthlyMatch[1].replace(",", "."))
        : 0,
      subscribers: Math.round(parseNumber(column(block, "subscribers"))),
      fundsUsd: parseMoney(column(block, "facilities")),
      balanceUsd: parseMoney(column(block, "balance")),
      weeks: Math.round(parseNumber(column(block, "weeks"))),
      expertsPct: parseNumber(column(block, "experts")),
      trades: Math.round(parseNumber(column(block, "trades"))),
      winPct: parseNumber(column(block, "plus")),
      activityPct: parseNumber(column(block, "activity")),
      profitFactor: parseNumber(column(block, "pf")),
      payoffUsd: parseMoney(column(block, "ep")),
      drawdownPct: parseNumber(column(block, "drawdown")),
      leverage: column(block, "leverage").replace(/<[^>]+>/g, "").trim(),
      realAccount: /ico_state real/i.test(block),
    });
  }

  return signals;
}
