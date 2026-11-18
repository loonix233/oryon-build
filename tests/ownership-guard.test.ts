import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * A-06: no hay RLS en Postgres, así que el aislamiento depende de que cada
 * consulta a un modelo con dueño filtre por `userId`. Este test recorre las
 * rutas de la API y falla si aparece una consulta sin ese filtro.
 *
 * Las excepciones son flujos que identifican al usuario por otro medio (token
 * del webhook, invitación o un id ya verificado antes).
 */
const ALLOWED: Record<string, string> = {
  "src/app/api/integrations/tradingview/[token]/route.ts":
    "El token del webhook identifica la integración y a su dueño.",
  "src/app/api/monitors/[id]/route.ts":
    "El monitor se lee antes con userId y luego se actualiza por su id.",
  "src/app/api/team/accept/route.ts":
    "La invitación se localiza por su token, único y de un solo uso.",
  "src/app/api/team/invite/route.ts":
    "Las plazas se filtran por ownerId, que es el titular que invita.",
};

const OPS = new Set([
  "findMany",
  "findFirst",
  "findUnique",
  "findUniqueOrThrow",
  "findFirstOrThrow",
  "count",
  "aggregate",
  "groupBy",
  "update",
  "updateMany",
  "delete",
  "deleteMany",
  "upsert",
]);

function ownedModels(): string[] {
  const schema = readFileSync(join(process.cwd(), "prisma", "schema.prisma"), "utf8");
  const models: string[] = [];
  let model = "";
  let hasUserId = false;

  const flush = () => {
    if (model && hasUserId) {
      models.push(model[0].toLowerCase() + model.slice(1));
    }
  };

  for (const line of schema.split(/\r?\n/)) {
    const start = line.match(/^model (\w+) \{/);
    if (start) {
      flush();
      model = start[1];
      hasUserId = false;
      continue;
    }
    if (line.trim() === "}") {
      flush();
      model = "";
      hasUserId = false;
      continue;
    }
    if (/^\s+userId\s+String\b/.test(line)) hasUserId = true;
  }
  flush();
  return models;
}

function apiFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...apiFiles(full));
    else if (entry.name.endsWith(".ts")) files.push(full);
  }
  return files;
}

describe("aislamiento por usuario en la API (A-06)", () => {
  it("cada consulta a un modelo con dueño filtra por userId", () => {
    const models = ownedModels();
    expect(models.length).toBeGreaterThan(20);

    const root = process.cwd();
    const offenders: string[] = [];
    const usedAllowlist = new Set<string>();

    for (const file of apiFiles(join(root, "src", "app", "api"))) {
      const text = readFileSync(file, "utf8");
      const relativePath = relative(root, file).split(sep).join("/");

      for (const model of models) {
        const pattern = new RegExp(`prisma\\.${model}\\.(\\w+)\\s*\\(`, "g");
        let match: RegExpExecArray | null;
        while ((match = pattern.exec(text))) {
          if (!OPS.has(match[1])) continue;
          const window = text.slice(match.index, match.index + 600);
          if (/userId/.test(window) || /user:\s*\{/.test(window)) continue;

          if (ALLOWED[relativePath]) {
            usedAllowlist.add(relativePath);
            continue;
          }

          const line = text.slice(0, match.index).split(/\r?\n/).length;
          offenders.push(`${relativePath}:${line} prisma.${model}.${match[1]}`);
        }
      }
    }

    expect(offenders).toEqual([]);

    // Una excepción que ya no hace falta debe desaparecer para no tapar fallos.
    const stale = Object.keys(ALLOWED).filter((file) => !usedAllowlist.has(file));
    expect(stale).toEqual([]);
  });
});
