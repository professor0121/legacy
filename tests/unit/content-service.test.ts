import { beforeEach, describe, expect, it, vi } from "vitest";
import { EMPTY_PERMISSIONS_MATRIX } from "@/lib/auth/rbac";
import type { PostRecord } from "@/schemas/post.schema";
import type { AuthenticatedUserContext } from "@/types/auth";

const postsStore = new Map<string, PostRecord>();
const trashedFiles: string[] = [];

vi.mock("@/repositories/posts.repository", () => ({
  postsRepository: {
    listAll: async () => Array.from(postsStore.values()),
    findByKey: async (id: string) => postsStore.get(id) ?? null,
    create: async (input: Record<string, unknown>) => {
      for (const existing of postsStore.values()) {
        if (existing.slug === input.slug) {
          throw new Error("Duplicate slug");
        }
      }
      const record: PostRecord = {
        id: "550e8400-e29b-41d4-a716-446655440500",
        title: String(input.title),
        slug: String(input.slug),
        excerpt: String(input.excerpt ?? ""),
        contentDocId: String(input.contentDocId),
        featuredMediaId: "",
        galleryMediaIds: [],
        categoryIds: [],
        tagIds: [],
        authorId: String(input.authorId),
        status: (input.status as PostRecord["status"]) ?? "draft",
        visibility: "public",
        publishedAt: String(input.publishedAt ?? ""),
        scheduledAt: String(input.scheduledAt ?? ""),
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        readingTime: Number(input.readingTime ?? 1),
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
      };
      postsStore.set(record.id, record);
      return record;
    },
    update: async (id: string, input: Record<string, unknown>) => {
      const curr = postsStore.get(id)!;
      const next: PostRecord = {
        ...curr,
        ...(input as Partial<PostRecord>),
        version: curr.version + 1,
      };
      postsStore.set(id, next);
      return next;
    },
    deleteByKey: async (id: string) => {
      postsStore.delete(id);
    },
  },
}));

vi.mock("@/repositories/pages.repository", () => ({
  pagesRepository: { listAll: async () => [], findByKey: async () => null },
}));

vi.mock("@/repositories/taxonomy.repository", () => ({
  categoriesRepository: { listAll: async () => [], findByKey: async () => null },
  tagsRepository: { listAll: async () => [], findByKey: async () => null },
}));

vi.mock("@/repositories/taxonomy-joins.repository", () => ({
  postCategoriesRepository: { syncForPost: async () => undefined },
  postTagsRepository: { syncForPost: async () => undefined },
}));

vi.mock("@/repositories/settings.repository", () => ({
  siteSettingsRepository: { getJson: async () => null },
}));

vi.mock("@/repositories/audit-logs.repository", () => ({
  auditLogsRepository: { recordEvent: async () => ({}) },
}));

vi.mock("@/services/docs-content.service", () => ({
  createContentDocument: async () => ({
    documentId: "doc-created-123",
    deserialized: {
      document: { schemaVersion: 1, blocks: [{ type: "paragraph", runs: [{ text: "Hi" }] }] },
      warnings: [],
      plainText: "Hi",
      wordCount: 1,
      readingTimeMinutes: 1,
      toc: [],
    },
  }),
  readContentDocument: async () => ({
    document: { schemaVersion: 1, blocks: [{ type: "paragraph", runs: [{ text: "Hi" }] }] },
    warnings: [],
    plainText: "Hi",
    wordCount: 1,
    readingTimeMinutes: 1,
    toc: [],
  }),
  writeContentDocument: async () => ({
    document: { schemaVersion: 1, blocks: [{ type: "paragraph", runs: [{ text: "Updated" }] }] },
    warnings: [],
    plainText: "Updated",
    wordCount: 1,
    readingTimeMinutes: 1,
    toc: [],
  }),
}));

vi.mock("@/services/revisions.service", () => ({
  saveContentSnapshot: async () => null,
  loadContentSnapshot: async () => ({}),
}));

vi.mock("@/lib/google/drive.client", () => ({
  trashDriveFile: async (id: string) => {
    trashedFiles.push(id);
  },
}));

import { AuthorizationError } from "@/services/auth.service";
import {
  createPostWithDoc,
  publishDueScheduledPosts,
  updatePostWithDoc,
} from "@/services/content.service";

function makeContext(options: {
  userId: string;
  publish: boolean;
  editOwnOnly: boolean;
}): AuthenticatedUserContext {
  const perms = structuredClone(EMPTY_PERMISSIONS_MATRIX);
  perms.adminDashboardAccess = true;
  perms.posts = {
    view: true,
    create: true,
    edit: true,
    editOwnOnly: options.editOwnOnly,
    delete: true,
    publish: options.publish,
  };

  return {
    user: {
      id: options.userId,
      email: "user@example.com",
      displayName: "User",
      avatarDriveFileId: "",
      bio: "",
      roleIds: [],
      status: "active",
      authProvider: "google",
      sessionVersion: 1,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      version: 1,
    },
    roles: [],
    permissions: perms,
    isSuperAdmin: false,
    session: {
      sub: options.userId,
      email: "user@example.com",
      sessionVersion: 1,
      authProvider: "google",
      iat: 1,
      exp: 9999999999,
    },
  };
}

describe("Content Service workflow, RBAC, rollback, and scheduling", () => {
  beforeEach(() => {
    postsStore.clear();
    trashedFiles.length = 0;
  });

  it("blocks Contributor from publishing and blocks editing another author's post", async () => {
    const contributor = makeContext({
      userId: "550e8400-e29b-41d4-a716-446655440001",
      publish: false,
      editOwnOnly: true,
    });

    await expect(
      createPostWithDoc(contributor, { title: "Attempt Publish", status: "published" })
    ).rejects.toBeInstanceOf(AuthorizationError);

    const draft = await createPostWithDoc(contributor, {
      title: "Contributor Draft",
      status: "draft",
    });
    expect(draft.status).toBe("draft");

    const otherUser = makeContext({
      userId: "550e8400-e29b-41d4-a716-446655440002",
      publish: false,
      editOwnOnly: true,
    });

    await expect(
      updatePostWithDoc(otherUser, draft.id, {
        title: "Hijack",
        expectedVersion: 1,
      })
    ).rejects.toBeInstanceOf(AuthorizationError);
  });

  it("cleans up newly created Google Doc if Sheets post creation fails", async () => {
    const editor = makeContext({
      userId: "550e8400-e29b-41d4-a716-446655440003",
      publish: true,
      editOwnOnly: false,
    });

    await createPostWithDoc(editor, { title: "First", slug: "same-slug" });

    await expect(
      createPostWithDoc(editor, { title: "Second", slug: "same-slug" })
    ).rejects.toThrow(/Duplicate slug/);

    expect(trashedFiles).toContain("doc-created-123");
  });

  it("publishes due scheduled posts and leaves future scheduled posts untouched", async () => {
    const dueId = "550e8400-e29b-41d4-a716-446655440601";
    const futureId = "550e8400-e29b-41d4-a716-446655440602";

    const base: PostRecord = {
      id: dueId,
      title: "Due Post",
      slug: "due-post",
      excerpt: "",
      contentDocId: "doc-1",
      featuredMediaId: "",
      galleryMediaIds: [],
      categoryIds: [],
      tagIds: [],
      authorId: "550e8400-e29b-41d4-a716-446655440003",
      status: "scheduled",
      visibility: "public",
      publishedAt: "",
      scheduledAt: "2026-01-01T10:00:00.000Z",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      readingTime: 1,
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
    };

    postsStore.set(dueId, base);
    postsStore.set(futureId, {
      ...base,
      id: futureId,
      title: "Future Post",
      slug: "future-post",
      scheduledAt: "2099-01-01T10:00:00.000Z",
    });

    const published = await publishDueScheduledPosts(new Date("2026-06-01T00:00:00.000Z"));
    expect(published).toHaveLength(1);
    expect(published[0]?.id).toBe(dueId);
    expect(postsStore.get(dueId)?.status).toBe("published");
    expect(postsStore.get(futureId)?.status).toBe("scheduled");
  });
});
