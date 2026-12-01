import Link from "next/link";
import { JournalForm, type JournalEntryFormValue } from "@/components/JournalForm";
import { DeleteJournalEntryButton } from "@/components/DeleteJournalEntryButton";
import { Nav } from "@/components/Nav";
import { PageHelp } from "@/components/PageHelp";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { formatDateTime, formatNumber, formatPct } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { toNumber, toNumberOrNull } from "@/lib/money";
import { ensureTradingFeatureSchema } from "@/lib/persistence/feature-schema";

export const instant = false;

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Diario de operaciones") };
}

function splitTags(value: string): string[] {
  return value
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}

export default async function JournalPage({
  searchParams,
}: {
  searchParams: Promise<{
    edit?: string;
    order?: string;
    deployment?: string;
    strategy?: string;
    symbol?: string;
  }>;
}) {
  const t = await getT();
  const user = await requireUser();
  await ensureTradingFeatureSchema();
  const query = await searchParams;

  const entries = await prisma.tradeJournalEntry.findMany({
    where: { userId: user.id },
    orderBy: [{ closedAt: "desc" }, { createdAt: "desc" }],
    take: 200,
    // La captura es un data URL de hasta 420 KB por entrada: no se trae para
    // la lista. Solo se carga la entrada completa cuando se va a editar.
    select: {
      id: true,
      symbol: true,
      side: true,
      setup: true,
      tags: true,
      notes: true,
      lesson: true,
      screenshotAlt: true,
      pnl: true,
      pnlPct: true,
      openedAt: true,
      closedAt: true,
      createdAt: true,
      rating: true,
      deploymentId: true,
      orderId: true,
      strategyId: true,
      versionId: true,
      strategy: { select: { id: true, name: true } },
      version: { select: { version: true } },
      deployment: { select: { id: true, symbol: true, mode: true } },
    },
  });

  const editing = query.edit
    ? await prisma.tradeJournalEntry.findFirst({
        where: { id: query.edit, userId: user.id },
        include: {
          strategy: { select: { id: true, name: true } },
          version: { select: { version: true } },
          deployment: { select: { id: true, symbol: true, mode: true } },
        },
      })
    : null;

  const editValue: JournalEntryFormValue | null = editing
    ? {
        id: editing.id,
        symbol: editing.symbol,
        side: editing.side,
        setup: editing.setup,
        tags: editing.tags,
        notes: editing.notes,
        lesson: editing.lesson,
        screenshotUrl: editing.screenshotUrl,
        screenshotAlt: editing.screenshotAlt,
        pnl: toNumberOrNull(editing.pnl),
        pnlPct: toNumberOrNull(editing.pnlPct),
        openedAt: editing.openedAt?.toISOString() ?? null,
        closedAt: editing.closedAt?.toISOString() ?? null,
        rating: editing.rating,
        deploymentId: editing.deploymentId,
        orderId: editing.orderId,
        strategyId: editing.strategyId,
        versionId: editing.versionId,
      }
    : null;

  const defaults: Partial<JournalEntryFormValue> = {
    symbol: query.symbol ?? "",
    deploymentId: query.deployment ?? null,
    strategyId: query.strategy ?? null,
  };

  if (!editing && query.order) {
    const order = await prisma.liveOrder.findFirst({
      where: { id: query.order, deployment: { userId: user.id } },
      include: {
        deployment: {
          select: { id: true, symbol: true, version: { select: { strategyId: true, id: true } } },
        },
      },
    });
    if (order) {
      defaults.symbol = order.deployment.symbol;
      defaults.side = order.side === "short" ? "short" : "long";
      defaults.pnl = toNumberOrNull(order.pnl);
      defaults.openedAt = order.openedAt.toISOString();
      defaults.closedAt = order.closedAt?.toISOString() ?? null;
      defaults.deploymentId = order.deployment.id;
      defaults.orderId = order.id;
      defaults.strategyId = order.deployment.version.strategyId;
      defaults.versionId = order.deployment.version.id;
    }
  } else if (!editing && query.deployment) {
    const deployment = await prisma.deployment.findFirst({
      where: { id: query.deployment, userId: user.id },
      select: {
        id: true,
        symbol: true,
        version: { select: { id: true, strategyId: true } },
      },
    });
    if (deployment) {
      defaults.symbol = deployment.symbol;
      defaults.deploymentId = deployment.id;
      defaults.strategyId = deployment.version.strategyId;
      defaults.versionId = deployment.version.id;
    }
  }

  const wins = entries.filter((entry) => toNumber(entry.pnl) > 0).length;
  const losses = entries.filter((entry) => toNumber(entry.pnl) < 0).length;
  const totalPnl = entries.reduce((sum, entry) => sum + toNumber(entry.pnl), 0);
  const rated = entries.filter((entry) => entry.rating !== null);
  const avgRating =
    rated.length > 0
      ? rated.reduce((sum, entry) => sum + (entry.rating ?? 0), 0) / rated.length
      : null;
  const tagCounts = new Map<string, number>();
  for (const entry of entries) {
    for (const tag of splitTags(entry.tags)) {
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    }
  }
  const topTags = [...tagCounts.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, 8);

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-12">
        <header className="mb-8 flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-accent">
              <span className="h-px w-6 bg-accent/40" />
              {t("diario")}
            </p>
            <h1 className="mt-3 font-display text-[38px] leading-none tracking-tight text-ink">
              {t("Lo que no escribes, se olvida")}
            </h1>
            <p className="mt-3 max-w-2xl text-[13px] leading-[1.8] text-muted">
              {t(
                "Notas, etiquetas, capturas y una lección por operación. El diario no mejora el backtest; mejora la siguiente decisión.",
              )}
            </p>
          </div>
          <Link
            href="/operar"
            className="self-start rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent sm:self-auto"
          >
            {t("Ver despliegues")}
          </Link>
        </header>

        <PageHelp
          title={t("Un diario que se pueda releer")}
          intro={t(
            "Cada entrada guarda el contexto de la operación y la lección. Las capturas se quedan en tu cuenta, no se envían a terceros.",
          )}
          items={[
            {
              title: t("Etiquetas"),
              body: t(
                "Agrupa por setup, sesión o error. Las etiquetas sirven para encontrar patrones en tu propio comportamiento.",
              ),
            },
            {
              title: t("Capturas"),
              body: t(
                "Sube una imagen pequeña o pega una URL. Las imágenes grandes se rechazan para no llenar la base.",
              ),
            },
            {
              title: t("Lecciones"),
              body: t(
                "Una frase concreta vale más que un párrafo genérico. Si no hay lección, la entrada sigue siendo útil como registro.",
              ),
            },
            {
              title: t("Versiones"),
              body: t(
                "El diario se puede vincular a una estrategia. El historial de versiones muestra qué cambió entre una y otra.",
              ),
            },
          ]}
        />

        <div className="mt-8">
          <JournalForm
            key={editValue?.id ?? "new"}
            entry={editValue}
            defaults={defaults}
          />
        </div>

        <section className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label={t("entradas")} value={String(entries.length)} />
          <Stat
            label={t("ganadoras / perdedoras")}
            value={`${wins} / ${losses}`}
          />
          <Stat
            label={t("PnL registrado")}
            value={entries.length ? formatNumber(totalPnl) : "—"}
            tone={totalPnl > 0 ? "up" : totalPnl < 0 ? "down" : undefined}
          />
          <Stat
            label={t("valoración media")}
            value={avgRating !== null ? `${avgRating.toFixed(1)} / 5` : "—"}
          />
        </section>

        {topTags.length > 0 && (
          <section className="mt-4 rounded-xl border border-line bg-surface p-4">
            <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted/60">
              {t("etiquetas más usadas")}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {topTags.map(([tag, count]) => (
                <span
                  key={tag}
                  className="rounded-full border border-line bg-surface-2 px-2.5 py-1 font-mono text-[10px] text-muted"
                >
                  {tag} · {count}
                </span>
              ))}
            </div>
          </section>
        )}

        <h2 className="mt-10 font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
          {t("Entradas")}
        </h2>

        {entries.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-line bg-surface px-6 py-10 text-center text-[12px] leading-relaxed text-muted">
            {t(
              "Todavía no hay operaciones en el diario. Añade una manualmente o desde un despliegue cerrado.",
            )}
          </p>
        ) : (
          <div className="mt-3 flex flex-col gap-3">
            {entries.map((entry) => (
              <article
                key={entry.id}
                className="cv-auto card-shadow-sm overflow-hidden rounded-xl border border-line bg-surface"
              >
                <header className="flex flex-wrap items-start justify-between gap-2 border-b border-line/70 px-5 py-3.5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <h3 className="font-display text-[22px] leading-none text-ink">
                        {entry.symbol || t("Sin símbolo")}
                      </h3>
                      {entry.side && (
                        <span
                          className={`font-mono text-[9px] uppercase tracking-[0.12em] ${
                            entry.side === "long" ? "text-up" : "text-down"
                          }`}
                        >
                          {t(entry.side)}
                        </span>
                      )}
                      {entry.pnl !== null && (
                        <span
                          className={`font-mono text-[11px] ${
                            toNumber(entry.pnl) >= 0 ? "text-up" : "text-down"
                          }`}
                        >
                          {formatNumber(toNumber(entry.pnl))}
                          {entry.pnlPct !== null
                            ? ` · ${formatPct(toNumber(entry.pnlPct))}`
                            : ""}
                        </span>
                      )}
                      {entry.rating !== null && (
                        <span className="font-mono text-[10px] text-accent-2">
                          {"★".repeat(entry.rating)}
                          {"☆".repeat(5 - entry.rating)}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.12em] text-muted/60">
                      {entry.closedAt
                        ? `${t("cerrada")} ${formatDateTime(entry.closedAt)}`
                        : entry.createdAt
                          ? formatDateTime(entry.createdAt)
                          : "—"}
                      {entry.setup ? ` · ${t(entry.setup)}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Link
                      href={`/diario?edit=${entry.id}#journal-form`}
                      className="text-[11px] text-accent transition hover:underline"
                    >
                      {t("Editar")}
                    </Link>
                    <DeleteJournalEntryButton id={entry.id} />
                  </div>
                </header>

                <div className="grid gap-4 px-5 py-4 sm:grid-cols-[1fr_auto]">
                  <div className="min-w-0">
                    {splitTags(entry.tags).length > 0 && (
                      <div className="mb-2 flex flex-wrap gap-1.5">
                        {splitTags(entry.tags).map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full border border-line bg-surface-2 px-2 py-0.5 font-mono text-[9px] text-muted"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                    {entry.notes && (
                      <p className="whitespace-pre-wrap text-[12px] leading-[1.8] text-muted">
                        {entry.notes}
                      </p>
                    )}
                    {entry.lesson && (
                      <p className="mt-3 border-l-2 border-accent/40 pl-3 text-[12px] italic leading-[1.75] text-ink/80">
                        {entry.lesson}
                      </p>
                    )}
                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[9px] text-muted/60">
                      {entry.strategy && (
                        <Link
                          href={`/strategies/${entry.strategy.id}`}
                          className="hover:text-accent"
                        >
                          {t(entry.strategy.name)}
                          {entry.version ? ` · v${entry.version.version}` : ""}
                        </Link>
                      )}
                      {entry.deployment && (
                        <Link
                          href={`/operar/${entry.deployment.id}`}
                          className="hover:text-accent"
                        >
                          {t("despliegue")} · {entry.deployment.symbol}
                        </Link>
                      )}
                      {entry.orderId && (
                        <span>
                          {t("orden")} {entry.orderId.slice(0, 8)}…
                        </span>
                      )}
                    </div>
                  </div>

                  {entry.screenshotAlt ? (
                    <span className="self-start rounded-full border border-line bg-surface-2 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.1em] text-muted">
                      {t("captura")}
                    </span>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "up" | "down";
}) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted/60">
        {label}
      </p>
      <p
        className={`mt-1 font-mono text-[18px] ${
          tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-ink/85"
        }`}
      >
        {value}
      </p>
    </div>
  );
}
