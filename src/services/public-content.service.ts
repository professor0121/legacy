import "server-only";
import { checkGoogleWorkspaceConfig } from "@/config/env";
import { workspacePublicCache } from "@/lib/cache/memory-cache";
import type { BlogContentDocument, TocHeading } from "@/lib/google/docs-serializer";
import { commentsRepository } from "@/repositories/comments.repository";
import { pagesRepository } from "@/repositories/pages.repository";
import { postsRepository } from "@/repositories/posts.repository";
import {
  navigationSettingsRepository,
  siteSettingsRepository,
  themeSettingsRepository,
} from "@/repositories/settings.repository";
import { categoriesRepository, tagsRepository } from "@/repositories/taxonomy.repository";
import { usersRepository } from "@/repositories/users.repository";
import type { PageRecord } from "@/schemas/page.schema";
import type { PostRecord } from "@/schemas/post.schema";
import type { CategoryRecord, TagRecord } from "@/schemas/taxonomy.schema";
import { readContentDocument } from "@/services/docs-content.service";

export interface PublicAuthorDto {
  id: string;
  displayName: string;
  bio: string;
}

export interface PublicPostSummary {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  featuredImageUrl: string | null;
  categories: Array<{ id: string; name: string; slug: string }>;
  tags: Array<{ id: string; name: string; slug: string }>;
  author: PublicAuthorDto;
  publishedAt: string;
  readingTime: number;
  isFeatured: boolean;
  viewCount: number;
}

export interface PublicCommentDto {
  id: string;
  postId: string;
  parentCommentId: string;
  authorName: string;
  body: string;
  createdAt: string;
}

export interface PublicSiteShell {
  siteName: string;
  tagline: string;
  siteUrl: string;
  contactEmail: string;
  footerText: string;
  copyrightText: string;
  primaryColor: string;
  accentColor: string;
  headerMenu: Array<{ label: string; href: string }>;
  footerMenu: Array<{ label: string; href: string }>;
  categories: CategoryRecord[];
}

const DEFAULT_SHELL: PublicSiteShell = {
  siteName: "WorkspacePress",
  tagline: "Editorial Insights, Guides & Industry News",
  siteUrl: "http://localhost:3000",
  contactEmail: "",
  footerText: "Independent guides, tutorials, and editorial research for modern builders and teams.",
  copyrightText: `© ${new Date().getFullYear()} WorkspacePress`,
  primaryColor: "#1d4ed8",
  accentColor: "#0f766e",
  headerMenu: [
    { label: "Home", href: "/" },
    { label: "Blog", href: "/blog" },
    { label: "Courses", href: "/courses" },
    { label: "News", href: "/news" },
    { label: "Guides", href: "/guides" },
    { label: "Resources", href: "/resources" },
    { label: "Contact", href: "/contact" },
  ],
  footerMenu: [
    { label: "About", href: "/about" },
    { label: "Courses", href: "/courses" },
    { label: "Trending", href: "/trending" },
    { label: "Newsletter", href: "/newsletter" },
    { label: "Editorial Guidelines", href: "/editorial-guidelines" },
    { label: "Privacy Policy", href: "/privacy-policy" },
    { label: "Terms", href: "/terms" },
    { label: "Contact", href: "/contact" },
  ],
  categories: [],
};

// Bounded in-memory view counter to prevent Google Sheets write-quota exhaustion on traffic bursts
const viewCounters = new Map<string, number>();

export function incrementPostViewCount(postId: string): number {
  const next = (viewCounters.get(postId) ?? 0) + 1;
  if (viewCounters.size > 5000 && !viewCounters.has(postId)) {
    const oldest = viewCounters.keys().next().value;
    if (oldest) viewCounters.delete(oldest);
  }
  viewCounters.set(postId, next);
  return next;
}

export function getPostViewCount(postId: string): number {
  return viewCounters.get(postId) ?? 0;
}

export interface TopicClusterSummary {
  id: string;
  name: string;
  slug: string;
  description: string;
  postCount: number;
  topPosts: Array<{ id: string; title: string; slug: string; readingTime: number }>;
}

export interface PublicHighlightsPayload {
  featuredSlides: PublicPostSummary[];
  topViewed: PublicPostSummary[];
  latestPosts: PublicPostSummary[];
  newsPosts: PublicPostSummary[];
  topicClusters: TopicClusterSummary[];
  generatedAt: string;
}

export async function getPublicSiteShell(): Promise<PublicSiteShell> {
  const config = checkGoogleWorkspaceConfig();
  if (!config.configured) return DEFAULT_SHELL;

  try {
    const [general, theme, menus, categories] = await Promise.all([
      siteSettingsRepository.getJson<Record<string, string>>("general"),
      themeSettingsRepository.getJson<Record<string, string>>("theme"),
      navigationSettingsRepository.getJson<{
        header?: Array<{ label: string; href: string }>;
        footer?: Array<{ label: string; href: string }>;
      }>("menus"),
      categoriesRepository.listAll(),
    ]);

    return {
      siteName: general?.siteName || DEFAULT_SHELL.siteName,
      tagline: general?.tagline || DEFAULT_SHELL.tagline,
      siteUrl: general?.siteUrl || DEFAULT_SHELL.siteUrl,
      contactEmail: general?.contactEmail || "",
      footerText: general?.footerText || DEFAULT_SHELL.footerText,
      copyrightText: general?.copyrightText || DEFAULT_SHELL.copyrightText,
      primaryColor: theme?.primaryColor || DEFAULT_SHELL.primaryColor,
      accentColor: theme?.accentColor || DEFAULT_SHELL.accentColor,
      headerMenu: menus?.header?.length ? menus.header : DEFAULT_SHELL.headerMenu,
      footerMenu: menus?.footer?.length ? menus.footer : DEFAULT_SHELL.footerMenu,
      categories: categories.filter((c) => c.status === "active"),
    };
  } catch {
    return DEFAULT_SHELL;
  }
}

function hydratePostSummary(
  post: PostRecord,
  catMap: Map<string, CategoryRecord>,
  tagMap: Map<string, TagRecord>,
  userMap: Map<string, PublicAuthorDto>
): PublicPostSummary {
  const author = userMap.get(post.authorId) ?? {
    id: post.authorId,
    displayName: "Editorial Team",
    bio: "",
  };

  return {
    id: post.id,
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt,
    featuredImageUrl: post.featuredMediaId
      ? `/api/media/${post.featuredMediaId}/file`
      : null,
    categories: post.categoryIds
      .map((id) => catMap.get(id))
      .filter((c): c is CategoryRecord => Boolean(c && c.status === "active"))
      .map((c) => ({ id: c.id, name: c.name, slug: c.slug })),
    tags: post.tagIds
      .map((id) => tagMap.get(id))
      .filter((t): t is TagRecord => Boolean(t && t.status === "active"))
      .map((t) => ({ id: t.id, name: t.name, slug: t.slug })),
    author,
    publishedAt: post.publishedAt || post.createdAt,
    readingTime: post.readingTime,
    isFeatured: post.isFeatured,
    viewCount: getPostViewCount(post.id),
  };
}

export async function listPublicPosts(options: {
  categorySlug?: string;
  tagSlug?: string;
  authorId?: string;
  query?: string;
  sort?: "latest" | "popular" | "title";
  page?: number;
  pageSize?: number;
} = {}): Promise<{
  items: PublicPostSummary[];
  featured: PublicPostSummary[];
  total: number;
  page: number;
  totalPages: number;
  categories: CategoryRecord[];
  tags: TagRecord[];
}> {
  const config = checkGoogleWorkspaceConfig();
  if (!config.configured) {
    return {
      items: [],
      featured: [],
      total: 0,
      page: 1,
      totalPages: 1,
      categories: [],
      tags: [],
    };
  }

  const [publishedPosts, categories, tags, users] = await Promise.all([
    postsRepository.listPublished(),
    categoriesRepository.listAll(),
    tagsRepository.listAll(),
    usersRepository.listAll(),
  ]);

  const activeCategories = categories.filter((c) => c.status === "active");
  const activeTags = tags.filter((t) => t.status === "active");
  const catMap = new Map(activeCategories.map((c) => [c.id, c]));
  const tagMap = new Map(activeTags.map((t) => [t.id, t]));
  const userMap = new Map<string, PublicAuthorDto>(
    users.map((u) => [u.id, { id: u.id, displayName: u.displayName, bio: u.bio }])
  );

  let filtered = publishedPosts;

  if (options.categorySlug) {
    const cat = activeCategories.find((c) => c.slug === options.categorySlug);
    filtered = cat ? filtered.filter((p) => p.categoryIds.includes(cat.id)) : [];
  }

  if (options.tagSlug) {
    const tag = activeTags.find((t) => t.slug === options.tagSlug);
    filtered = tag ? filtered.filter((p) => p.tagIds.includes(tag.id)) : [];
  }

  if (options.authorId) {
    filtered = filtered.filter((p) => p.authorId === options.authorId);
  }

  if (options.query?.trim()) {
    const q = options.query.trim().toLowerCase();
    filtered = filtered.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.excerpt.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q)
    );
  }

  const summaries = filtered.map((p) => hydratePostSummary(p, catMap, tagMap, userMap));

  if (options.sort === "popular") {
    summaries.sort((a, b) => b.viewCount - a.viewCount || b.publishedAt.localeCompare(a.publishedAt));
  } else if (options.sort === "title") {
    summaries.sort((a, b) => a.title.localeCompare(b.title));
  }

  const allHydrated = publishedPosts.map((p) => hydratePostSummary(p, catMap, tagMap, userMap));
  const featured = allHydrated.filter((p) => p.isFeatured).slice(0, 3);

  const pageSize = options.pageSize ?? 9;
  const page = Math.max(1, options.page ?? 1);
  const total = summaries.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const start = (page - 1) * pageSize;

  return {
    items: summaries.slice(start, start + pageSize),
    featured,
    total,
    page: Math.min(page, totalPages),
    totalPages,
    categories: activeCategories,
    tags: activeTags,
  };
}

export async function getPublicPostBySlug(slug: string): Promise<{
  post: PostRecord;
  summary: PublicPostSummary;
  content: BlogContentDocument;
  toc: TocHeading[];
  relatedPosts: PublicPostSummary[];
  previousPost: { title: string; slug: string } | null;
  nextPost: { title: string; slug: string } | null;
  comments: PublicCommentDto[];
} | null> {
  const config = checkGoogleWorkspaceConfig();
  if (!config.configured) return null;

  const [publishedPosts, categories, tags, users] = await Promise.all([
    postsRepository.listPublished(),
    categoriesRepository.listAll(),
    tagsRepository.listAll(),
    usersRepository.listAll(),
  ]);

  const idx = publishedPosts.findIndex((p) => p.slug === slug);
  if (idx === -1) return null;

  const post = publishedPosts[idx]!;
  incrementPostViewCount(post.id);

  const catMap = new Map(categories.map((c) => [c.id, c]));
  const tagMap = new Map(tags.map((t) => [t.id, t]));
  const userMap = new Map<string, PublicAuthorDto>(
    users.map((u) => [u.id, { id: u.id, displayName: u.displayName, bio: u.bio }])
  );

  const [doc, approvedComments] = await Promise.all([
    readContentDocument(post.contentDocId, { usePublicCache: true }),
    commentsRepository.listApprovedForPost(post.id),
  ]);

  const summary = hydratePostSummary(post, catMap, tagMap, userMap);

  const relatedRaw = publishedPosts
    .filter(
      (p) =>
        p.id !== post.id &&
        (p.categoryIds.some((c) => post.categoryIds.includes(c)) ||
          p.tagIds.some((t) => post.tagIds.includes(t)))
    )
    .slice(0, 3);

  const previousPost =
    idx + 1 < publishedPosts.length
      ? { title: publishedPosts[idx + 1]!.title, slug: publishedPosts[idx + 1]!.slug }
      : null;
  const nextPost =
    idx - 1 >= 0
      ? { title: publishedPosts[idx - 1]!.title, slug: publishedPosts[idx - 1]!.slug }
      : null;

  return {
    post,
    summary,
    content: doc.document,
    toc: doc.toc,
    relatedPosts: relatedRaw.map((p) => hydratePostSummary(p, catMap, tagMap, userMap)),
    previousPost,
    nextPost,
    comments: approvedComments.map((c) => ({
      id: c.id,
      postId: c.postId,
      parentCommentId: c.parentCommentId,
      authorName: c.guestName || userMap.get(c.authorUserId)?.displayName || "Reader",
      body: c.body,
      createdAt: c.createdAt,
    })),
  };
}

export async function getPublicPageBySlug(slug: string): Promise<{
  page: PageRecord;
  content: BlogContentDocument;
} | null> {
  const config = checkGoogleWorkspaceConfig();
  if (!config.configured) return null;

  const page = await pagesRepository.findBySlug(slug);
  if (!page || page.status !== "published") return null;

  const doc = await readContentDocument(page.contentDocId, { usePublicCache: true });
  return { page, content: doc.document };
}

export async function getPublicAuthorById(id: string): Promise<PublicAuthorDto | null> {
  const config = checkGoogleWorkspaceConfig();
  if (!config.configured) return null;

  const user = await usersRepository.findByKey(id);
  if (!user || user.status !== "active") return null;

  return {
    id: user.id,
    displayName: user.displayName,
    bio: user.bio,
  };
}

function attachLiveViewCounts(posts: PublicPostSummary[]): PublicPostSummary[] {
  return posts.map((post) => ({
    ...post,
    viewCount: getPostViewCount(post.id),
  }));
}

export interface PublicAuthorWithStats extends PublicAuthorDto {
  postCount: number;
  latestPosts: Array<{ id: string; title: string; slug: string; readingTime: number }>;
}

export async function listPublicAuthorsWithStats(): Promise<PublicAuthorWithStats[]> {
  const config = checkGoogleWorkspaceConfig();
  if (!config.configured) return [];

  const [publishedPosts, users] = await Promise.all([
    postsRepository.listPublished(),
    usersRepository.listAll(),
  ]);

  const activeUsers = users.filter((u) => u.status === "active");
  return activeUsers
    .map((user) => {
      const authored = publishedPosts.filter((p) => p.authorId === user.id);
      return {
        id: user.id,
        displayName: user.displayName,
        bio: user.bio,
        postCount: authored.length,
        latestPosts: authored.slice(0, 3).map((p) => ({
          id: p.id,
          title: p.title,
          slug: p.slug,
          readingTime: p.readingTime,
        })),
      };
    })
    .filter((a) => a.postCount > 0 || a.bio.trim().length > 0)
    .sort((a, b) => b.postCount - a.postCount || a.displayName.localeCompare(b.displayName));
}

export async function getPublicHighlights(
  options: { bypassCache?: boolean } = {}
): Promise<PublicHighlightsPayload> {
  const config = checkGoogleWorkspaceConfig();
  if (!config.configured) {
    return {
      featuredSlides: [],
      topViewed: [],
      latestPosts: [],
      newsPosts: [],
      topicClusters: [],
      generatedAt: new Date().toISOString(),
    };
  }

  const cacheKey = "public:highlights:v1";
  if (!options.bypassCache) {
    const cached = workspacePublicCache.get<PublicHighlightsPayload>(cacheKey);
    if (cached) {
      const topViewedRefreshed = attachLiveViewCounts(cached.topViewed).sort(
        (a, b) => b.viewCount - a.viewCount || b.publishedAt.localeCompare(a.publishedAt)
      );
      return {
        ...cached,
        featuredSlides: attachLiveViewCounts(cached.featuredSlides),
        topViewed: topViewedRefreshed,
        latestPosts: attachLiveViewCounts(cached.latestPosts),
        newsPosts: attachLiveViewCounts(cached.newsPosts),
      };
    }
  }

  const [publishedPosts, categories, tags, users] = await Promise.all([
    postsRepository.listPublished(),
    categoriesRepository.listAll(),
    tagsRepository.listAll(),
    usersRepository.listAll(),
  ]);

  const activeCategories = categories.filter((c) => c.status === "active");
  const activeTags = tags.filter((t) => t.status === "active");
  const catMap = new Map(activeCategories.map((c) => [c.id, c]));
  const tagMap = new Map(activeTags.map((t) => [t.id, t]));
  const userMap = new Map<string, PublicAuthorDto>(
    users.map((u) => [u.id, { id: u.id, displayName: u.displayName, bio: u.bio }])
  );

  const hydrated = publishedPosts.map((p) => hydratePostSummary(p, catMap, tagMap, userMap));

  const featuredExplicit = hydrated.filter((p) => p.isFeatured);
  const featuredSlides = (
    featuredExplicit.length >= 3
      ? featuredExplicit
      : [...featuredExplicit, ...hydrated.filter((p) => !p.isFeatured)]
  ).slice(0, 5);

  const topViewed = [...hydrated]
    .sort((a, b) => b.viewCount - a.viewCount || b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, 5);

  const latestPosts = hydrated.slice(0, 9);

  const newsTagged = hydrated.filter((p) =>
    p.categories.some((c) =>
      ["news", "update", "updates", "announcement", "announcements", "release"].some((kw) =>
        c.slug.toLowerCase().includes(kw) || c.name.toLowerCase().includes(kw)
      )
    )
  );
  const newsPosts = (newsTagged.length > 0 ? newsTagged : hydrated).slice(0, 5);

  const topicClusters: TopicClusterSummary[] = activeCategories
    .map((cat) => {
      const catPosts = hydrated.filter((p) => p.categories.some((c) => c.id === cat.id));
      return {
        id: cat.id,
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        postCount: catPosts.length,
        topPosts: catPosts.slice(0, 2).map((p) => ({
          id: p.id,
          title: p.title,
          slug: p.slug,
          readingTime: p.readingTime,
        })),
      };
    })
    .sort((a, b) => b.postCount - a.postCount || a.name.localeCompare(b.name));

  const payload: PublicHighlightsPayload = {
    featuredSlides,
    topViewed,
    latestPosts,
    newsPosts,
    topicClusters,
    generatedAt: new Date().toISOString(),
  };

  workspacePublicCache.set(cacheKey, payload, 30);
  return payload;
}
