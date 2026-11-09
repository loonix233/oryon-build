import type { MetadataRoute } from "next";
import { prisma } from "@/lib/db";
import { DEFAULT_LOCALE, LOCALES } from "@/lib/i18n/config";
import { BLOG, COMPARISONS, MARKETS, TIMEFRAMES, TYPES } from "@/lib/seo/content";
import { localizedUrl, siteUrl } from "@/lib/seo/metadata";

/** Alternativas hreflang de una ruta, en el mismo formato que la metadata. */
function languagesFor(path: string): Record<string, string> {
  const languages: Record<string, string> = {};
  for (const locale of LOCALES) {
    languages[locale.code] = localizedUrl(path, locale.code);
  }
  languages["x-default"] = localizedUrl(path, DEFAULT_LOCALE);
  return languages;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const now = new Date();

  const staticPaths = [
    "/",
    "/aprender",
    "/glosario",
    "/comparativas",
    "/blog",
    "/biblioteca",
    "/precios",
    "/confianza",
    "/estado",
    "/seguridad",
    "/docs",
    "/legal",
    "/legal/terminos",
    "/legal/privacidad",
    "/legal/cookies",
    "/legal/reembolsos",
    "/legal/aviso-legal",
    "/descargar",
    "/empezar",
    "/contacto",
    ...MARKETS.map((item) => `/mercados/${item.slug}`),
    ...TIMEFRAMES.map((item) => `/temporalidades/${item.slug}`),
    ...TYPES.map((item) => `/tipos/${item.slug}`),
    ...COMPARISONS.map((item) => `/comparativas/${item.slug}`),
    ...BLOG.map((item) => `/blog/${item.slug}`),
  ];

  const entries: MetadataRoute.Sitemap = staticPaths.map((path) => ({
    url: `${base}${path}`,
    lastModified: now,
    changeFrequency: path === "/" ? "daily" : "weekly",
    priority:
      path === "/"
        ? 1
        : path.startsWith("/blog") || path.startsWith("/aprender")
          ? 0.8
          : 0.7,
    alternates: { languages: languagesFor(path) },
  }));

  try {
    const shares = await prisma.strategyShare.findMany({
      where: { isPublic: true },
      select: {
        id: true,
        publishedAt: true,
        updatedAt: true,
        version: { select: { strategy: { select: { userId: true } } } },
      },
      take: 1_000,
    });

    for (const share of shares) {
      entries.push({
        url: `${base}/biblioteca/${share.id}`,
        lastModified: share.updatedAt ?? share.publishedAt ?? now,
        changeFrequency: "weekly",
        priority: 0.6,
        alternates: { languages: languagesFor(`/biblioteca/${share.id}`) },
      });
    }

    const authors = new Set(
      shares.map((share) => share.version.strategy.userId).filter(Boolean),
    );
    for (const authorId of authors) {
      entries.push({
        url: `${base}/u/${authorId}`,
        lastModified: now,
        changeFrequency: "weekly",
        priority: 0.5,
        alternates: { languages: languagesFor(`/u/${authorId}`) },
      });
    }
  } catch {
    // Si la base no está disponible, el sitemap estático sigue siendo válido.
  }

  return entries;
}
