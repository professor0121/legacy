import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommentRecord } from "@/schemas/operations.schema";
import type { PostRecord } from "@/schemas/post.schema";

const mockPosts: PostRecord[] = [
  {
    id: "550e8400-e29b-41d4-a716-446655440701",
    title: "Published Guide",
    slug: "published-guide",
    excerpt: "Learn Google Workspace CMS",
    contentDocId: "doc-pub",
    featuredMediaId: "",
    galleryMediaIds: [],
    categoryIds: ["550e8400-e29b-41d4-a716-446655440801"],
    tagIds: [],
    authorId: "550e8400-e29b-41d4-a716-446655440901",
    status: "published",
    visibility: "public",
    publishedAt: "2026-02-01T10:00:00.000Z",
    scheduledAt: "",
    createdAt: "2026-02-01T10:00:00.000Z",
    updatedAt: "2026-02-01T10:00:00.000Z",
    readingTime: 4,
    allowComments: true,
    isFeatured: true,
    canonicalUrl: "",
    seoTitle: "",
    seoDescription: "",
    seoKeywords: "",
    ogMediaId: "",
    robotsIndex: true,
    robotsFollow: true,
    structuredDataJson: "",
    version: 1,
  },
  {
    id: "550e8400-e29b-41d4-a716-446655440702",
    title: "Secret Draft",
    slug: "secret-draft",
    excerpt: "Internal only",
    contentDocId: "doc-draft",
    featuredMediaId: "",
    galleryMediaIds: [],
    categoryIds: [],
    tagIds: [],
    authorId: "550e8400-e29b-41d4-a716-446655440901",
    status: "draft",
    visibility: "public",
    publishedAt: "",
    scheduledAt: "",
    createdAt: "2026-02-02T10:00:00.000Z",
    updatedAt: "2026-02-02T10:00:00.000Z",
    readingTime: 2,
    allowComments: true,
    isFeatured: false,
    canonicalUrl: "",
    seoTitle: "",
    seoDescription: "",
    seoKeywords: "",
    ogMediaId: "",
    robotsIndex: true,
    robotsFollow: true,
    structuredDataJson: "",
    version: 1,
  },
  {
    id: "550e8400-e29b-41d4-a716-446655440703",
    title: "Private Published",
    slug: "private-published",
    excerpt: "Not public",
    contentDocId: "doc-priv",
    featuredMediaId: "",
    galleryMediaIds: [],
    categoryIds: [],
    tagIds: [],
    authorId: "550e8400-e29b-41d4-a716-446655440901",
    status: "published",
    visibility: "private",
    publishedAt: "2026-02-03T10:00:00.000Z",
    scheduledAt: "",
    createdAt: "2026-02-03T10:00:00.000Z",
    updatedAt: "2026-02-03T10:00:00.000Z",
    readingTime: 2,
    allowComments: true,
    isFeatured: false,
    canonicalUrl: "",
    seoTitle: "",
    seoDescription: "",
    seoKeywords: "",
    ogMediaId: "",
    robotsIndex: true,
    robotsFollow: true,
    structuredDataJson: "",
    version: 1,
  },
];

const mockComments: CommentRecord[] = [
  {
    id: "550e8400-e29b-41d4-a716-446655440601",
    postId: "550e8400-e29b-41d4-a716-446655440701",
    parentCommentId: "",
    authorUserId: "",
    guestName: "Alice",
    guestEmail: "alice-private@example.com",
    body: "Great article!",
    status: "approved",
    createdAt: "2026-02-02T00:00:00.000Z",
    updatedAt: "2026-02-02T00:00:00.000Z",
    version: 1,
  },
  {
    id: "550e8400-e29b-41d4-a716-446655440602",
    postId: "550e8400-e29b-41d4-a716-446655440701",
    parentCommentId: "",
    authorUserId: "",
    guestName: "Spammer",
    guestEmail: "spam@example.com",
    body: "Buy stuff",
    status: "pending",
    createdAt: "2026-02-03T00:00:00.000Z",
    updatedAt: "2026-02-03T00:00:00.000Z",
    version: 1,
  },
];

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

vi.mock("@/repositories/posts.repository", () => ({
  postsRepository: {
    listPublished: async () =>
      mockPosts.filter((p) => p.status === "published" && p.visibility === "public"),
  },
}));

vi.mock("@/repositories/taxonomy.repository", () => ({
  categoriesRepository: {
    listAll: async () => [
      {
        id: "550e8400-e29b-41d4-a716-446655440801",
        name: "Engineering",
        slug: "engineering",
        description: "",
        parentCategoryId: "",
        mediaId: "",
        seoTitle: "",
        seoDescription: "",
        status: "active",
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        version: 1,
      },
    ],
  },
  tagsRepository: { listAll: async () => [] },
}));

vi.mock("@/repositories/users.repository", () => ({
  usersRepository: {
    listAll: async () => [
      {
        id: "550e8400-e29b-41d4-a716-446655440901",
        email: "secret-author-email@example.com",
        displayName: "Jane Author",
        avatarDriveFileId: "",
        bio: "Writer",
        roleIds: [],
        status: "active",
        authProvider: "google",
        sessionVersion: 1,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        version: 1,
      },
    ],
  },
}));

vi.mock("@/repositories/comments.repository", () => ({
  commentsRepository: {
    listApprovedForPost: async (postId: string) =>
      mockComments.filter((c) => c.postId === postId && c.status === "approved"),
  },
}));

vi.mock("@/services/docs-content.service", () => ({
  readContentDocument: async () => ({
    document: {
      schemaVersion: 1,
      blocks: [{ type: "heading", level: 2, runs: [{ text: "Overview" }] }],
    },
    warnings: [],
    plainText: "Overview",
    wordCount: 1,
    readingTimeMinutes: 1,
    toc: [{ id: "overview", level: 2, text: "Overview" }],
  }),
}));

import { getPublicPostBySlug, listPublicPosts } from "@/services/public-content.service";

describe("Public content visibility and privacy boundaries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("never exposes draft/private posts or author emails in public listings", async () => {
    const res = await listPublicPosts();
    expect(res.items).toHaveLength(1);
    expect(res.items[0]?.slug).toBe("published-guide");
    expect(JSON.stringify(res)).not.toContain("secret-author-email@example.com");
    expect(JSON.stringify(res)).not.toContain("secret-draft");
    expect(JSON.stringify(res)).not.toContain("private-published");
  });

  it("blocks draft post access and exposes only approved comments without guestEmail", async () => {
    const draft = await getPublicPostBySlug("secret-draft");
    expect(draft).toBeNull();

    const post = await getPublicPostBySlug("published-guide");
    expect(post).not.toBeNull();
    expect(post?.comments).toHaveLength(1);
    expect(post?.comments[0]?.authorName).toBe("Alice");
    expect(JSON.stringify(post?.comments)).not.toContain("alice-private@example.com");
    expect(JSON.stringify(post?.comments)).not.toContain("Buy stuff");
  });
});
