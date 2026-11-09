import { z } from "zod";

const screenshotSchema = z
  .string()
  .max(600_000)
  .refine(
    (value) =>
      value === "" ||
      /^https?:\/\//i.test(value) ||
      /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(value),
    "La captura debe ser una URL http(s) o una imagen data:image.",
  );

export const journalEntrySchema = z.object({
  symbol: z.string().trim().max(24).default(""),
  side: z.enum(["long", "short", ""]).default(""),
  setup: z.string().trim().max(80).default(""),
  tags: z.string().max(200).default(""),
  notes: z.string().max(4_000).default(""),
  lesson: z.string().max(2_000).default(""),
  screenshotUrl: screenshotSchema.default(""),
  screenshotAlt: z.string().trim().max(200).default(""),
  pnl: z.number().finite().nullable().optional(),
  pnlPct: z.number().finite().nullable().optional(),
  openedAt: z.string().datetime().nullable().optional(),
  closedAt: z.string().datetime().nullable().optional(),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  deploymentId: z.string().min(1).nullable().optional(),
  orderId: z.string().min(1).nullable().optional(),
  strategyId: z.string().min(1).nullable().optional(),
  versionId: z.string().min(1).nullable().optional(),
});

export const journalEntryUpdateSchema = journalEntrySchema.partial();

export type JournalEntryInput = z.infer<typeof journalEntrySchema>;
export type JournalEntryUpdate = z.infer<typeof journalEntryUpdateSchema>;

/** Etiquetas legibles, sin duplicados y separadas por comas. */
export function normalizeTags(value: string): string {
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const raw of value.split(",")) {
    const tag = raw.trim().replace(/\s+/g, " ").slice(0, 32);
    if (!tag) continue;
    const key = tag.toLocaleLowerCase("es");
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(tag);
    if (tags.length >= 12) break;
  }
  return tags.join(", ");
}
