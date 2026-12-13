import "server-only";
import type { Metadata } from "next";
import { z } from "zod";
import { checkGoogleWorkspaceConfig, getServerEnv } from "@/config/env";
import { workspacePublicCache } from "@/lib/cache/memory-cache";
import {
  integrationSettingsRepository,
  seoSettingsRepository,
  siteSettingsRepository,
} from "@/repositories/settings.repository";
import type { PageRecord } from "@/schemas/page.schema";
import type { PostRecord } from "@/schemas/post.schema";
import type { CategoryRecord, TagRecord } from "@/schemas/taxonomy.schema";

export const globalSeoConfigSchema = z.object({
  siteTitle: z.string().min(1).default("WorkspacePress"),
  siteDescription: z
    .string()
    .default("Production blogging platform powered by Google Workspace."),
  titleTemplate: z.string().default("%s | WorkspacePress"),
  defaultOgMediaId: z.string().default(""),
  canonicalBaseUrl: z.string().default("http://localhost:3000"),
  robotsIndex: z.boolean().default(true),
  robotsFollow: z.boolean().default(true),
  organizationName: z.string().default("WorkspacePress"),
  organizationLogoUrl: z.string().default(""),
  twitterHandle: z.string().default(""),
  socialProfileUrls: z.array(z.string()).default([]),
  googleVerificationCode: z.string().default(""),
  bingVerificationCode: z.string().default(""),
  enableJsonLd: z.boolean().default(true),
});

export type GlobalSeoConfig = z.infer<typeof globalSeoConfigSchema>;

export async function getGlobalSeoConfig(): Promise<GlobalSeoConfig> {
  const env = getServerEnv();
  const fallback = globalSeoConfigSchema.parse({
    siteTitle: env.NEXT_PUBLIC_SITE_NAME,
    canonicalBaseUrl: env.NEXT_PUBLIC_APP_URL,
    organizationName: env.NEXT_PUBLIC_SITE_NAME,
  });

  const config = checkGoogleWorkspaceConfig();
  if (!config.configured) return fallback;

  try {
    const [seoRaw, generalRaw] = await Promise.all([
      seoSettingsRepository.getJson<Record<string, unknown>>("defaults"),
      siteSettingsRepository.getJson<Record<string, unknown>>("general"),
    ]);

    return globalSeoConfigSchema.parse({
      ...fallback,
      siteTitle:
        (seoRaw?.siteTitle as string | undefined) ||
        (generalRaw?.siteName as string | undefined) ||
        fallback.siteTitle,
      siteDescription:
        (seoRaw?.siteDescription as string | undefined) ||
        (seoRaw?.defaultDescription as string | undefined) ||
        fallback.siteDescription,
      titleTemplate:
        (seoRaw?.titleTemplate as string | undefined) || fallback.titleTemplate,
      defaultOgMediaId: (seoRaw?.defaultOgMediaId as string | undefined) ?? "",
      canonicalBaseUrl:
        (seoRaw?.canonicalBaseUrl as string | undefined) ||
        (generalRaw?.siteUrl as string | undefined) ||
        fallback.canonicalBaseUrl,
      robotsIndex:
        typeof seoRaw?.robotsIndex === "boolean" ? seoRaw.robotsIndex : true,
      robotsFollow:
        typeof seoRaw?.robotsFollow === "boolean" ? seoRaw.robotsFollow : true,
      organizationName:
        (seoRaw?.organizationName as string | undefined) ||
        (generalRaw?.siteName as string | undefined) ||
        fallback.organizationName,
      organizationLogoUrl:
        (seoRaw?.organizationLogoUrl as string | undefined) ?? "",
      twitterHandle: (seoRaw?.twitterHandle as string | undefined) ?? "",
      socialProfileUrls: Array.isArray(seoRaw?.socialProfileUrls)
        ? (seoRaw.socialProfileUrls as string[])
        : [],
      googleVerificationCode:
        (seoRaw?.googleVerificationCode as string | undefined) ?? "",
      bingVerificationCode:
        (seoRaw?.bingVerificationCode as string | undefined) ?? "",
      enableJsonLd:
        typeof seoRaw?.enableJsonLd === "boolean" ? seoRaw.enableJsonLd : true,
    });
  } catch {
    return fallback;
  }
}

export function resolveAbsoluteUrl(baseUrl: string, path: string): string {
  const cleanBase = baseUrl.replace(/\/$/, "");
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${cleanBase}${cleanPath}`;
}

export async function buildRootMetadata(): Promise<Metadata> {
  const seo = await getGlobalSeoConfig();
  const baseUrl = seo.canonicalBaseUrl.replace(/\/$/, "");
  const defaultOgImage = seo.defaultOgMediaId
    ? resolveAbsoluteUrl(baseUrl, `/api/media/${seo.defaultOgMediaId}/file`)
    : undefined;

  let gscToken = seo.googleVerificationCode;
  let metaDomainToken = "";

  if (checkGoogleWorkspaceConfig().configured) {
    const cacheKey = "public:seo:verification-tokens";
    const cachedTokens = workspacePublicCache.get<{ gsc: string; meta: string }>(cacheKey);
    if (cachedTokens) {
      gscToken = gscToken || cachedTokens.gsc;
      metaDomainToken = cachedTokens.meta;
    } else {
      const [gscRaw, pixelRaw] = await Promise.all([
        integrationSettingsRepository
          .getJson<{ verificationMetaToken?: string }>("gsc")
          .catch(() => null),
        integrationSettingsRepository
          .getJson<{ domainVerificationCode?: string }>("meta_pixel")
          .catch(() => null),
      ]);
      const resolvedGsc = gscRaw?.verificationMetaToken || "";
      const resolvedMeta = pixelRaw?.domainVerificationCode || "";
      workspacePublicCache.set(
        cacheKey,
        { gsc: resolvedGsc, meta: resolvedMeta },
        getServerEnv().PUBLIC_CACHE_TTL_SECONDS
      );
      gscToken = gscToken || resolvedGsc;
      metaDomainToken = resolvedMeta;
    }
  }

  const verificationOther: Record<string, string> = {};
  if (seo.bingVerificationCode) verificationOther["msvalidate.01"] = seo.bingVerificationCode;
  if (metaDomainToken) verificationOther["facebook-domain-verification"] = metaDomainToken;

  return {
    metadataBase: new URL(baseUrl),
    title: {
      default: seo.siteTitle,
      template: seo.titleTemplate.includes("%s") ? seo.titleTemplate : `%s | ${seo.siteTitle}`,
    },
    description: seo.siteDescription,
    alternates: {
      canonical: baseUrl,
      types: {
        "application/rss+xml": `${baseUrl}/feed.xml`,
      },
    },
    robots: {
      index: seo.robotsIndex,
      follow: seo.robotsFollow,
    },
    openGraph: {
      type: "website",
      siteName: seo.siteTitle,
      title: seo.siteTitle,
      description: seo.siteDescription,
      url: baseUrl,
      ...(defaultOgImage ? { images: [{ url: defaultOgImage }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: seo.siteTitle,
      description: seo.siteDescription,
      ...(seo.twitterHandle ? { creator: seo.twitterHandle } : {}),
      ...(defaultOgImage ? { images: [defaultOgImage] } : {}),
    },
    verification:
      gscToken || Object.keys(verificationOther).length > 0
        ? {
            google: gscToken || undefined,
            other: Object.keys(verificationOther).length > 0 ? verificationOther : undefined,
          }
        : undefined,
  };
}

export async function buildPostMetadata(post: PostRecord): Promise<Metadata> {
  const seo = await getGlobalSeoConfig();
  const baseUrl = seo.canonicalBaseUrl.replace(/\/$/, "");
  const title = post.seoTitle.trim() || post.title;
  const description = post.seoDescription.trim() || post.excerpt.trim() || seo.siteDescription;
  const canonical = post.canonicalUrl.trim() || `${baseUrl}/posts/${post.slug}`;
  const ogMediaId = post.ogMediaId || post.featuredMediaId || seo.defaultOgMediaId;
  const ogImage = ogMediaId
    ? resolveAbsoluteUrl(baseUrl, `/api/media/${ogMediaId}/file`)
    : undefined;

  return {
    title,
    description,
    keywords: post.seoKeywords
      ? post.seoKeywords
          .split(",")
          .map((k) => k.trim())
          .filter(Boolean)
      : undefined,
    alternates: {
      canonical,
    },
    robots: {
      index: seo.robotsIndex && post.robotsIndex,
      follow: seo.robotsFollow && post.robotsFollow,
    },
    openGraph: {
      type: "article",
      title,
      description,
      url: canonical,
      publishedTime: post.publishedAt || post.createdAt,
      modifiedTime: post.updatedAt,
      ...(ogImage ? { images: [{ url: ogImage }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...(ogImage ? { images: [ogImage] } : {}),
    },
  };
}

export async function buildPageMetadata(page: PageRecord): Promise<Metadata> {
  const seo = await getGlobalSeoConfig();
  const baseUrl = seo.canonicalBaseUrl.replace(/\/$/, "");
  const title = page.seoTitle.trim() || page.title;
  const description = page.seoDescription.trim() || seo.siteDescription;
  const canonical = page.canonicalUrl.trim() || `${baseUrl}/pages/${page.slug}`;
  const ogMediaId = page.ogMediaId || page.featuredMediaId || seo.defaultOgMediaId;
  const ogImage = ogMediaId
    ? resolveAbsoluteUrl(baseUrl, `/api/media/${ogMediaId}/file`)
    : undefined;

  return {
    title,
    description,
    alternates: { canonical },
    robots: {
      index: seo.robotsIndex && page.robotsIndex,
      follow: seo.robotsFollow && page.robotsFollow,
    },
    openGraph: {
      type: "website",
      title,
      description,
      url: canonical,
      ...(ogImage ? { images: [{ url: ogImage }] } : {}),
    },
  };
}

export async function buildTaxonomyMetadata(
  kind: "category" | "tag",
  item: CategoryRecord | TagRecord
): Promise<Metadata> {
  const seo = await getGlobalSeoConfig();
  const baseUrl = seo.canonicalBaseUrl.replace(/\/$/, "");
  const title = item.seoTitle.trim() || item.name;
  const description = item.seoDescription.trim() || item.description || seo.siteDescription;
  const canonical =
    kind === "category"
      ? `${baseUrl}/categories/${item.slug}`
      : `${baseUrl}/tags/${item.slug}`;

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      type: "website",
      title,
      description,
      url: canonical,
    },
  };
}
