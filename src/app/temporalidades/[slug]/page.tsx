export const instant = false;

import { notFound } from "next/navigation";
import { ArticlePage } from "@/components/seo/ArticlePage";
import { TIMEFRAMES } from "@/lib/seo/content";
import { seoMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = TIMEFRAMES.find((item) => item.slug === slug);
  if (!article) return { title: "Temporalidad" };
  return seoMetadata({
    path: `/temporalidades/${article.slug}`,
    title: article.title,
    description: article.description,
    eyebrow: article.eyebrow,
    type: "article",
  });
}

export default async function TimeframePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = TIMEFRAMES.find((item) => item.slug === slug);
  if (!article) notFound();
  return <ArticlePage article={article} path={`/temporalidades/${slug}`} />;
}
