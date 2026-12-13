import type { MetadataRoute } from "next";
import { checkGoogleWorkspaceConfig } from "@/config/env";
import { pagesRepository } from "@/repositories/pages.repository";
import { postsRepository } from "@/repositories/posts.repository";
import { categoriesRepository, tagsRepository } from "@/repositories/taxonomy.repository";
import { getGlobalSeoConfig } from "@/services/seo.service";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const seo = await getGlobalSeoConfig();
  const baseUrl = seo.canonicalBaseUrl.replace(/\/$/, "");
  const entries: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, changeFrequency: "daily", priority: 1 },
    { url: `${baseUrl}/blog`, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/courses`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${baseUrl}/news`, changeFrequency: "daily", priority: 0.85 },
    { url: `${baseUrl}/guides`, changeFrequency: "weekly", priority: 0.85 },
    { url: `${baseUrl}/trending`, changeFrequency: "daily", priority: 0.8 },
    { url: `${baseUrl}/topics`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${baseUrl}/resources`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${baseUrl}/newsletter`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${baseUrl}/authors`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/editorial-guidelines`, changeFrequency: "yearly", priority: 0.4 },
    { url: `${baseUrl}/about`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${baseUrl}/contact`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${baseUrl}/privacy-policy`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${baseUrl}/terms`, changeFrequency: "yearly", priority: 0.3 },
  ];

  const config = checkGoogleWorkspaceConfig();
  if (!config.configured) {
    return entries;
  }

  try {
    const [posts, pages, categories, tags] = await Promise.all([
      postsRepository.listPublished(),
      pagesRepository.listAll(),
      categoriesRepository.listAll(),
      tagsRepository.listAll(),
    ]);

    for (const post of posts) {
      if (!post.robotsIndex) continue;
      entries.push({
        url: `${baseUrl}/posts/${post.slug}`,
        lastModified: new Date(post.updatedAt || post.publishedAt || post.createdAt),
        changeFrequency: "weekly",
        priority: post.isFeatured ? 0.9 : 0.8,
      });
    }

    for (const page of pages) {
      if (page.status !== "published" || !page.robotsIndex) continue;
      entries.push({
        url: `${baseUrl}/pages/${page.slug}`,
        lastModified: new Date(page.updatedAt || page.createdAt),
        changeFrequency: "monthly",
        priority: 0.7,
      });
    }

    for (const cat of categories) {
      if (cat.status !== "active") continue;
      entries.push({
        url: `${baseUrl}/categories/${cat.slug}`,
        lastModified: new Date(cat.updatedAt || cat.createdAt),
        changeFrequency: "weekly",
        priority: 0.6,
      });
    }

    for (const tag of tags) {
      if (tag.status !== "active") continue;
      entries.push({
        url: `${baseUrl}/tags/${tag.slug}`,
        lastModified: new Date(tag.updatedAt || tag.createdAt),
        changeFrequency: "weekly",
        priority: 0.5,
      });
    }
  } catch {
    return entries;
  }

  return entries;
}
