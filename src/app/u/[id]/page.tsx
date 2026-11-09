import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import { Nav } from "@/components/Nav";
import { PublicStrategyCard } from "@/components/PublicStrategyCard";
import { formatDate, formatPct } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { getPublicProfile } from "@/lib/library/strategies";
import { seoMetadata } from "@/lib/seo/metadata";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const profile = await getPublicProfile(id);
  if (!profile) return { title: "Perfil público" };
  return seoMetadata({
    path: `/u/${id}`,
    title: `${profile.name} · Estrategias públicas`,
    description:
      profile.bio || `Estrategias públicas de ${profile.name} en Oryon.`,
    eyebrow: "perfil público",
  });
}

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const t = await getT();
  const { id } = await params;
  const profile = await getPublicProfile(id);
  if (!profile) notFound();

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-12">
        <Link
          href="/biblioteca"
          className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted transition hover:text-accent"
        >
          ← {t("biblioteca")}
        </Link>

        <header className="mt-5 border-b border-line pb-6">
          <p className="font-mono text-[9px] uppercase tracking-[0.28em] text-accent">
            {t("perfil público")}
          </p>
          <div className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <h1 className="font-display text-[38px] leading-none tracking-tight text-ink">
                {profile.name}
              </h1>
              {profile.bio && (
                <p className="mt-3 max-w-2xl text-[13px] leading-[1.8] text-muted">
                  {profile.bio}
                </p>
              )}
              <p className="mt-3 font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted/60">
                {t("en Oryon desde")} {formatDate(new Date(profile.createdAt))}
              </p>
            </div>
            <Link
              href="/biblioteca"
              className="self-start rounded-full border border-line bg-surface px-5 py-2 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent sm:self-auto"
            >
              {t("Volver a la biblioteca")}
            </Link>
          </div>
        </header>

        <section className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat
            label={t("Estrategias públicas")}
            value={String(profile.stats.published)}
          />
          <Stat
            label={t("Mejor ranking")}
            value={
              profile.stats.bestRank === null
                ? "—"
                : `#${profile.stats.bestRank}`
            }
            hint={
              profile.stats.bestScore === null
                ? undefined
                : `score ${profile.stats.bestScore.toFixed(2)}`
            }
          />
          <Stat
            label={t("Retorno medio")}
            value={
              profile.stats.averageReturnPct === null
                ? "—"
                : formatPct(profile.stats.averageReturnPct)
            }
            tone={
              profile.stats.averageReturnPct === null
                ? undefined
                : profile.stats.averageReturnPct >= 0
                  ? "up"
                  : "down"
            }
          />
          <Stat
            label={t("Drawdown medio")}
            value={
              profile.stats.averageDrawdownPct === null
                ? "—"
                : `${profile.stats.averageDrawdownPct.toFixed(2)}%`
            }
            hint={`${profile.stats.clones} ${t("clones")}`}
            tone="down"
          />
        </section>

        <div className="mt-6 flex items-baseline justify-between gap-2 border-b border-line pb-3">
          <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            {t("estrategias publicadas")}
          </h2>
          <span className="font-mono text-[10px] text-muted/60">
            {profile.strategies.length}
          </span>
        </div>

        {profile.strategies.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-line bg-surface px-8 py-12 text-center">
            <p className="font-display text-[24px] text-ink">
              {t("Este perfil todavía no tiene estrategias públicas")}
            </p>
            <p className="mx-auto mt-2 max-w-md text-[12.5px] leading-relaxed text-muted">
              {t(
                "Cuando publique una estrategia desde su ficha aparecerá aquí y en la biblioteca.",
              )}
            </p>
          </div>
        ) : (
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {profile.strategies.map((strategy) => (
              <PublicStrategyCard
                key={strategy.id}
                strategy={strategy}
                t={t}
              />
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
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "up" | "down";
}) {
  return (
    <div className="rounded-xl border border-line bg-surface px-4 py-3.5">
      <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted/60">
        {label}
      </p>
      <p
        className={`mt-1 font-mono text-[18px] ${
          tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-ink"
        }`}
      >
        {value}
      </p>
      {hint && <p className="mt-0.5 text-[10px] text-muted/70">{hint}</p>}
    </div>
  );
}
