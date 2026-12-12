import { describe, expect, it, vi } from "vitest";
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
  buildOrganizationJsonLd,
  buildWebSiteJsonLd,
  validateJsonLdObject,
} from "@/lib/seo/json-ld";
import { normalizeRedirectPath } from "@/repositories/redirects.repository";
import type { PostRecord } from "@/schemas/post.schema";

vi.mock("@/config/env", async () => {
  const actual = await vi.importActual<typeof import("@/config/env")>("@/config/env");
  return {
    ...actual,
    checkGoogleWorkspaceConfig: () => ({
      configured: true,
      authMode: "oauth" as const,
      missingKeys: [],
    }),
  };
});

const samplePublishedPost: PostRecord = {
  id: "550e8400-e29b-41d4-a716-446655440701",
  title: "SEO Architecture",
  slug: "seo-architecture",
  excerpt: "How SEO works",
  contentDocId: "doc-1",
  featuredMediaId: "550e8400-e29b-41d4-a716-446655440999",
  galleryMediaIds: [],
  categoryIds: [],
  tagIds: [],
  authorId: "550e8400-e29b-41d4-a716-446655440001",
  status: "published",
  visibility: "public",
  publishedAt: "2026-03-01T10:00:00.000Z",
  scheduledAt: "",
  createdAt: "2026-03-01T10:00:00.000Z",
  updatedAt: "2026-03-02T10:00:00.000Z",
  readingTime: 3,
  allowComments: true,
  isFeatured: true,
  canonicalUrl: "",
  seoTitle: "Custom SEO Title",
  seoDescription: "Custom SEO Description",
  seoKeywords: "seo, nextjs",
  ogMediaId: "",
  robotsIndex: false,
  robotsFollow: true,
  structuredDataJson: "",
  version: 1,
};

vi.mock("@/repositories/settings.repository", () => ({
  seoSettingsRepository: {
    getJson: async () => ({
      siteTitle: "WorkspacePress",
      siteDescription: "Default Desc",
      canonicalBaseUrl: "https://blog.example.com",
      robotsIndex: true,
      robotsFollow: true,
      organizationName: "WorkspacePress Org",
    }),
  },
  siteSettingsRepository: {
    getJson: async () => ({}),
  },
}));

vi.mock("@/repositories/posts.repository", () => ({
  postsRepository: {
    listPublished: async () => [
      samplePublishedPost,
      {
        ...samplePublishedPost,
        id: "550e8400-e29b-41d4-a716-446655440702",
        slug: "indexed-post",
        robotsIndex: true,
      },
    ],
  },
}));

vi.mock("@/repositories/pages.repository", () => ({
  pagesRepository: { listAll: async () => [] },
}));
vi.mock("@/repositories/taxonomy.repository", () => ({
  categoriesRepository: { listAll: async () => [] },
  tagsRepository: { listAll: async () => [] },
}));

import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { buildPostMetadata } from "@/services/seo.service";

describe("SEO JSON-LD, Metadata, Sitemap, Robots, and Redirects", () => {
  it("builds and validates WebSite, Organization, Breadcrumb, and Article JSON-LD", () => {
    const website = buildWebSiteJsonLd({
      siteName: "WorkspacePress",
      siteUrl: "https://blog.example.com/",
    });
    const org = buildOrganizationJsonLd({
      name: "WorkspacePress",
      url: "https://blog.example.com",
    });
    const breadcrumb = buildBreadcrumbJsonLd([
      { name: "Home", itemUrl: "https://blog.example.com/" },
    ]);
    const article = buildArticleJsonLd({
      headline: "SEO Guide",
      description: "Desc",
      url: "https://blog.example.com/posts/seo",
      datePublished: "2026-03-01T00:00:00.000Z",
      dateModified: "2026-03-01T00:00:00.000Z",
      authorName: "Alice",
      publisherName: "WorkspacePress",
    });

    expect(validateJsonLdObject(website).valid).toBe(true);
    expect(validateJsonLdObject(org).valid).toBe(true);
    expect(validateJsonLdObject(breadcrumb).valid).toBe(true);
    expect(validateJsonLdObject(article).valid).toBe(true);
    expect(validateJsonLdObject({ "@type": "Article" }).valid).toBe(false);
  });

  it("generates Next.js post metadata honoring canonical, OG image, and robots directives", async () => {
    const meta = await buildPostMetadata(samplePublishedPost);
    expect(meta.title).toBe("Custom SEO Title");
    expect(meta.description).toBe("Custom SEO Description");
    expect(meta.alternates?.canonical).toBe("https://blog.example.com/posts/seo-architecture");
    expect(meta.robots).toEqual({ index: false, follow: true });
  });

  it("excludes noindex posts from sitemap and generates robots.txt disallow rules", async () => {
    const entries = await sitemap();
    const urls = entries.map((e) => e.url);
    expect(urls).toContain("https://blog.example.com/posts/indexed-post");
    expect(urls).not.toContain("https://blog.example.com/posts/seo-architecture");

    const robotsConfig = await robots();
    expect(robotsConfig.sitemap).toBe("https://blog.example.com/sitemap.xml");
    expect(JSON.stringify(robotsConfig.rules)).toContain("/admin");
  });

  it("normalizes redirect source paths consistently", () => {
    expect(normalizeRedirectPath("old-post/")).toBe("/old-post");
    expect(normalizeRedirectPath("/")).toBe("/");
  });
});
