import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
const strats = await prisma.strategy.findMany({
  where: { name: { contains: "Cripto 5m" } },
  select: { id: true, name: true, versions: { select: { id: true, definition: true }, orderBy: { version: "desc" }, take: 1 } }
});
for (const s of strats) {
  const v = s.versions[0];
  const def = v.definition;
  def.risk.trailingTakeProfitMode = "percent";
  def.risk.trailingTakeProfitPct = 1.5;
  def.risk.trailingTakeProfitActivationPct = 0.5;
  const out = { strategyId: s.id, versionId: v.id, name: s.name, definition: def };
  console.log(JSON.stringify(out));
}
await prisma.$disconnect();
