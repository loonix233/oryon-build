export const instant = false;

import { notFound } from "next/navigation";
import { ArticlePage } from "@/components/seo/ArticlePage";
import { MARKETS } from "@/lib/seo/content";
import { seoMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = MARKETS.find((item) => item.slug === slug);
  if (!article) return { title: "Mercado" };
  return seoMetadata({
    path: `/mercados/${article.slug}`,
    title: article.title,
    description: article.description,
    eyebrow: article.eyebrow,
    type: "article",
  });
}

export default async function MarketPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = MARKETS.find((item) => item.slug === slug);
  if (!article) notFound();
  return <ArticlePage article={article} path={`/mercados/${slug}`} />;
}
