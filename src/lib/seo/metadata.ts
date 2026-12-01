import type { Metadata } from "next";
import { DEFAULT_LOCALE, LOCALES, type Locale } from "@/lib/i18n/config";
import { getLocale } from "@/lib/i18n/server";

/**
 * URL pública del sitio. En Vercel se usa `VERCEL_URL`; en local, el puerto de
 * Next. No incluye barra final.
 */
export function siteUrl(): string {
  // El dominio público canónico manda, aunque la petición llegue por el alias
  // de Vercel o por la app de escritorio.
  const configured =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.ORYON_APP_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  if (process.env.VERCEL_URL?.trim()) {
    return `https://${process.env.VERCEL_URL.trim()}`;
  }
  return `http://localhost:${process.env.PORT || 3000}`;
}

export function localizedUrl(path: string, locale: Locale): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (locale === DEFAULT_LOCALE) return `${siteUrl()}${normalized}`;
  return `${siteUrl()}${normalized}?lang=${locale}`;
}

export function ogImageUrl(input: {
  title: string;
  subtitle?: string;
  eyebrow?: string;
}): string {
  const params = new URLSearchParams();
  params.set("title", input.title.slice(0, 120));
  if (input.subtitle) params.set("subtitle", input.subtitle.slice(0, 220));
  if (input.eyebrow) params.set("eyebrow", input.eyebrow.slice(0, 48));
  return `${siteUrl()}/api/og?${params.toString()}`;
}

/**
 * Metadatos SEO con canonical, hreflang para los idiomas configurados y una
 * imagen OG generada por página.
 */
export async function seoMetadata(input: {
  path: string;
  title: string;
  description: string;
  eyebrow?: string;
  type?: "website" | "article";
}): Promise<Metadata> {
  const locale = await getLocale();
  const canonical = localizedUrl(input.path, locale);
  const languages: Record<string, string> = {};
  for (const item of LOCALES) {
    languages[item.code] = localizedUrl(input.path, item.code);
  }
  languages["x-default"] = localizedUrl(input.path, DEFAULT_LOCALE);

  const image = ogImageUrl({
    title: input.title,
    subtitle: input.description,
    eyebrow: input.eyebrow,
  });

  return {
    title: input.title,
    description: input.description,
    alternates: { canonical, languages },
    robots: { index: true, follow: true },
    openGraph: {
      type: input.type ?? "website",
      title: input.title,
      description: input.description,
      url: canonical,
      siteName: "Oryon",
      locale: locale.replace("-", "_"),
      images: [
        {
          url: image,
          width: 1200,
          height: 630,
          alt: input.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: input.title,
      description: input.description,
      images: [image],
    },
  };
}
