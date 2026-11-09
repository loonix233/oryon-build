export const instant = false;

import { notFound } from "next/navigation";
import { ArticlePage } from "@/components/seo/ArticlePage";
import { BLOG } from "@/lib/seo/content";
import { seoMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = BLOG.find((item) => item.slug === slug);
  if (!article) return { title: "Blog técnico" };
  return seoMetadata({
    path: `/blog/${article.slug}`,
    title: article.title,
    description: article.description,
    eyebrow: article.eyebrow,
    type: "article",
  });
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = BLOG.find((item) => item.slug === slug);
  if (!article) notFound();
  return <ArticlePage article={article} path={`/blog/${slug}`} />;
}
