import "server-only";
import { hasPermission } from "@/lib/auth/rbac";
import type { BlogContentDocument } from "@/lib/google/docs-serializer";
import { trashDriveFile } from "@/lib/google/drive.client";
import { slugify } from "@/lib/utils";
import { auditLogsRepository } from "@/repositories/audit-logs.repository";
import { pagesRepository } from "@/repositories/pages.repository";
import { postsRepository } from "@/repositories/posts.repository";
import { siteSettingsRepository } from "@/repositories/settings.repository";
import { postCategoriesRepository, postTagsRepository } from "@/repositories/taxonomy-joins.repository";
import { categoriesRepository, tagsRepository } from "@/repositories/taxonomy.repository";
import type { PageRecord } from "@/schemas/page.schema";
import type { PostRecord } from "@/schemas/post.schema";
import type { CategoryRecord, TagRecord } from "@/schemas/taxonomy.schema";
import { AuthorizationError } from "@/services/auth.service";
import {
  createContentDocument,
  readContentDocument,
  writeContentDocument,
} from "@/services/docs-content.service";
import { loadContentSnapshot, saveContentSnapshot } from "@/services/revisions.service";
import type { AuthenticatedUserContext } from "@/types/auth";

export class ContentValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ContentValidationError";
  }
}

async function getContentFolderIds(): Promise<{ postsFolder?: string; pagesFolder?: string }> {
  const folders = await siteSettingsRepository.getJson<{
    contentPosts?: string;
    contentPages?: string;
  }>("drive_folders");
  return {
    postsFolder: folders?.contentPosts,
    pagesFolder: folders?.contentPages,
  };
}

async function validatePostReferences(input: {
  categoryIds?: string[];
  tagIds?: string[];
}): Promise<void> {
  if (input.categoryIds && input.categoryIds.length > 0) {
    const categories = await categoriesRepository.listAll({ bypassCache: true });
    const validIds = new Set(categories.map((c) => c.id));
    for (const id of input.categoryIds) {
      if (!validIds.has(id)) {
        throw new ContentValidationError(`Referenced category does not exist: ${id}`);
      }
    }
  }
  if (input.tagIds && input.tagIds.length > 0) {
    const tags = await tagsRepository.listAll({ bypassCache: true });
    const validIds = new Set(tags.map((t) => t.id));
    for (const id of input.tagIds) {
      if (!validIds.has(id)) {
        throw new ContentValidationError(`Referenced tag does not exist: ${id}`);
      }
    }
  }
}

export interface CreateOrUpdatePostPayload {
  title: string;
  slug?: string;
  excerpt?: string;
  content?: BlogContentDocument;
  featuredMediaId?: string;
  galleryMediaIds?: string[];
  categoryIds?: string[];
  tagIds?: string[];
  status?: "draft" | "published" | "scheduled" | "archived";
  visibility?: "public" | "private" | "unlisted";
  publishedAt?: string;
  scheduledAt?: string;
  allowComments?: boolean;
  isFeatured?: boolean;
  canonicalUrl?: string;
  seoTitle?: string;
  seoDescription?: string;
  seoKeywords?: string;
  ogMediaId?: string;
  robotsIndex?: boolean;
  robotsFollow?: boolean;
  structuredDataJson?: string;
}

export async function createPostWithDoc(
  ctx: AuthenticatedUserContext,
  payload: CreateOrUpdatePostPayload
): Promise<PostRecord> {
  if (!hasPermission(ctx, "posts", "create")) {
    throw new AuthorizationError(403, "Missing permission posts:create.");
  }

  const desiredStatus = payload.status ?? "draft";
  if (
    (desiredStatus === "published" || desiredStatus === "scheduled") &&
    !hasPermission(ctx, "posts", "publish")
  ) {
    throw new AuthorizationError(403, "Missing permission posts:publish.");
  }

  if (desiredStatus === "scheduled" && !payload.scheduledAt) {
    throw new ContentValidationError("Scheduled posts require a scheduledAt date/time.");
  }

  await validatePostReferences({
    categoryIds: payload.categoryIds,
    tagIds: payload.tagIds,
  });

  const slug = slugify(payload.slug || payload.title);
  if (!slug) {
    throw new ContentValidationError("A valid title or slug is required.");
  }

  const { postsFolder } = await getContentFolderIds();
  const { documentId, deserialized } = await createContentDocument({
    title: payload.title,
    targetFolderId: postsFolder,
    initialContent: payload.content,
  });

  try {
    const publishedAt =
      desiredStatus === "published"
        ? payload.publishedAt || new Date().toISOString()
        : payload.publishedAt || "";

    const created = await postsRepository.create({
      title: payload.title,
      slug,
      excerpt: payload.excerpt ?? "",
      contentDocId: documentId,
      featuredMediaId: payload.featuredMediaId ?? "",
      galleryMediaIds: payload.galleryMediaIds ?? [],
      categoryIds: payload.categoryIds ?? [],
      tagIds: payload.tagIds ?? [],
      authorId: ctx.user.id,
      status: desiredStatus,
      visibility: payload.visibility ?? "public",
      publishedAt,
      scheduledAt: payload.scheduledAt ?? "",
      readingTime: deserialized.readingTimeMinutes,
      allowComments: payload.allowComments ?? true,
      isFeatured: payload.isFeatured ?? false,
      canonicalUrl: payload.canonicalUrl ?? "",
      seoTitle: payload.seoTitle ?? "",
      seoDescription: payload.seoDescription ?? "",
      seoKeywords: payload.seoKeywords ?? "",
      ogMediaId: payload.ogMediaId ?? "",
      robotsIndex: payload.robotsIndex ?? true,
      robotsFollow: payload.robotsFollow ?? true,
      structuredDataJson: payload.structuredDataJson ?? "",
    });

    await Promise.all([
      postCategoriesRepository.syncForPost(created.id, created.categoryIds),
      postTagsRepository.syncForPost(created.id, created.tagIds),
      saveContentSnapshot({
        entityType: "post",
        entityId: created.id,
        version: created.version,
        title: created.title,
        savedBy: ctx.user.email,
        content: deserialized.document,
      }).catch(() => null),
      auditLogsRepository.recordEvent({
        actorUserId: ctx.user.id,
        action: "POST_CREATED",
        entityType: "Posts",
        entityId: created.id,
        summary: `Created post "${created.title}" (${created.status}).`,
        requestId: "",
      }),
    ]);

    return created;
  } catch (error) {
    // Compensating cleanup to avoid orphan Google Doc if Sheets write fails
    await trashDriveFile(documentId).catch(() => undefined);
    throw error;
  }
}

export async function getPostWithDoc(
  ctx: AuthenticatedUserContext,
  id: string
): Promise<{ post: PostRecord; content: BlogContentDocument; readingTime: number } | null> {
  if (!hasPermission(ctx, "posts", "view")) {
    throw new AuthorizationError(403, "Missing permission posts:view.");
  }

  const post = await postsRepository.findByKey(id, { bypassCache: true });
  if (!post) return null;

  const doc = await readContentDocument(post.contentDocId);
  return {
    post,
    content: doc.document,
    readingTime: doc.readingTimeMinutes,
  };
}

export async function updatePostWithDoc(
  ctx: AuthenticatedUserContext,
  id: string,
  payload: Partial<CreateOrUpdatePostPayload> & {
    expectedVersion: number;
    saveSnapshot?: boolean;
  }
): Promise<PostRecord> {
  const existing = await postsRepository.findByKey(id, { bypassCache: true });
  if (!existing) {
    throw new ContentValidationError(`Post not found: ${id}`);
  }

  if (!hasPermission(ctx, "posts", "edit", existing.authorId)) {
    throw new AuthorizationError(403, "Missing permission posts:edit for this post.");
  }

  if (
    payload.status &&
    payload.status !== existing.status &&
    (payload.status === "published" || payload.status === "scheduled") &&
    !hasPermission(ctx, "posts", "publish")
  ) {
    throw new AuthorizationError(403, "Missing permission posts:publish.");
  }

  await validatePostReferences({
    categoryIds: payload.categoryIds,
    tagIds: payload.tagIds,
  });

  let readingTime = existing.readingTime;
  let snapshotContent: BlogContentDocument | undefined;

  if (payload.content) {
    const updatedDoc = await writeContentDocument(existing.contentDocId, payload.content);
    readingTime = updatedDoc.readingTimeMinutes;
    snapshotContent = updatedDoc.document;
  }

  const nextStatus = payload.status ?? existing.status;
  const nextSlug = payload.slug !== undefined ? slugify(payload.slug) : existing.slug;
  if (!nextSlug) {
    throw new ContentValidationError("Slug cannot be empty.");
  }

  const nextPublishedAt =
    nextStatus === "published" && !existing.publishedAt && !payload.publishedAt
      ? new Date().toISOString()
      : (payload.publishedAt ?? existing.publishedAt);

  const updated = await postsRepository.update(id, {
    title: payload.title,
    slug: nextSlug,
    excerpt: payload.excerpt,
    featuredMediaId: payload.featuredMediaId,
    galleryMediaIds: payload.galleryMediaIds,
    categoryIds: payload.categoryIds,
    tagIds: payload.tagIds,
    status: nextStatus,
    visibility: payload.visibility,
    publishedAt: nextPublishedAt,
    scheduledAt: payload.scheduledAt,
    readingTime,
    allowComments: payload.allowComments,
    isFeatured: payload.isFeatured,
    canonicalUrl: payload.canonicalUrl,
    seoTitle: payload.seoTitle,
    seoDescription: payload.seoDescription,
    seoKeywords: payload.seoKeywords,
    ogMediaId: payload.ogMediaId,
    robotsIndex: payload.robotsIndex,
    robotsFollow: payload.robotsFollow,
    structuredDataJson: payload.structuredDataJson,
    expectedVersion: payload.expectedVersion,
  });

  if (payload.categoryIds) {
    await postCategoriesRepository.syncForPost(updated.id, updated.categoryIds);
  }
  if (payload.tagIds) {
    await postTagsRepository.syncForPost(updated.id, updated.tagIds);
  }

  if (payload.saveSnapshot && snapshotContent) {
    await saveContentSnapshot({
      entityType: "post",
      entityId: updated.id,
      version: updated.version,
      title: updated.title,
      savedBy: ctx.user.email,
      content: snapshotContent,
    }).catch(() => null);
  }

  await auditLogsRepository.recordEvent({
    actorUserId: ctx.user.id,
    action: "POST_UPDATED",
    entityType: "Posts",
    entityId: updated.id,
    summary: `Updated post "${updated.title}" (v${updated.version}, ${updated.status}).`,
    requestId: "",
  });

  return updated;
}

export async function duplicatePost(
  ctx: AuthenticatedUserContext,
  id: string
): Promise<PostRecord> {
  if (!hasPermission(ctx, "posts", "create")) {
    throw new AuthorizationError(403, "Missing permission posts:create.");
  }

  const existing = await postsRepository.findByKey(id, { bypassCache: true });
  if (!existing) {
    throw new ContentValidationError(`Post not found: ${id}`);
  }

  const doc = await readContentDocument(existing.contentDocId);
  const uniqueSuffix = Date.now().toString(36);

  return createPostWithDoc(ctx, {
    title: `${existing.title} (Copy)`,
    slug: `${existing.slug}-copy-${uniqueSuffix}`,
    excerpt: existing.excerpt,
    content: doc.document,
    featuredMediaId: existing.featuredMediaId,
    galleryMediaIds: existing.galleryMediaIds,
    categoryIds: existing.categoryIds,
    tagIds: existing.tagIds,
    status: "draft",
    visibility: existing.visibility,
    allowComments: existing.allowComments,
    isFeatured: false,
    seoTitle: existing.seoTitle,
    seoDescription: existing.seoDescription,
    seoKeywords: existing.seoKeywords,
    ogMediaId: existing.ogMediaId,
    robotsIndex: existing.robotsIndex,
    robotsFollow: existing.robotsFollow,
  });
}

export async function restorePostRevision(
  ctx: AuthenticatedUserContext,
  postId: string,
  snapshotFileId: string
): Promise<PostRecord> {
  const existing = await postsRepository.findByKey(postId, { bypassCache: true });
  if (!existing) {
    throw new ContentValidationError(`Post not found: ${postId}`);
  }

  if (!hasPermission(ctx, "posts", "edit", existing.authorId)) {
    throw new AuthorizationError(403, "Missing permission posts:edit.");
  }

  const snapshot = await loadContentSnapshot(snapshotFileId);
  if (snapshot.entityId !== postId) {
    throw new ContentValidationError("Snapshot does not belong to this post.");
  }

  return updatePostWithDoc(ctx, postId, {
    content: snapshot.content,
    expectedVersion: existing.version,
    saveSnapshot: true,
  });
}

export async function deletePostWithDoc(
  ctx: AuthenticatedUserContext,
  id: string
): Promise<void> {
  const existing = await postsRepository.findByKey(id, { bypassCache: true });
  if (!existing) {
    throw new ContentValidationError(`Post not found: ${id}`);
  }

  if (!hasPermission(ctx, "posts", "delete", existing.authorId)) {
    throw new AuthorizationError(403, "Missing permission posts:delete for this post.");
  }

  await postsRepository.deleteByKey(id);
  await Promise.all([
    postCategoriesRepository.syncForPost(id, []),
    postTagsRepository.syncForPost(id, []),
    trashDriveFile(existing.contentDocId).catch(() => undefined),
    auditLogsRepository.recordEvent({
      actorUserId: ctx.user.id,
      action: "POST_DELETED",
      entityType: "Posts",
      entityId: id,
      summary: `Deleted post "${existing.title}" and moved Doc ${existing.contentDocId} to Trash.`,
      requestId: "",
    }),
  ]);
}

export async function bulkManagePosts(
  ctx: AuthenticatedUserContext,
  ids: string[],
  action: "publish" | "draft" | "archive" | "delete"
): Promise<{ processed: number }> {
  let processed = 0;
  for (const id of ids) {
    const post = await postsRepository.findByKey(id, { bypassCache: true });
    if (!post) continue;

    if (action === "delete") {
      await deletePostWithDoc(ctx, id);
    } else {
      const nextStatus =
        action === "publish" ? "published" : action === "draft" ? "draft" : "archived";
      await updatePostWithDoc(ctx, id, {
        status: nextStatus,
        expectedVersion: post.version,
      });
    }
    processed += 1;
  }
  return { processed };
}

export async function publishDueScheduledPosts(
  now: Date = new Date()
): Promise<PostRecord[]> {
  const allPosts = await postsRepository.listAll({ bypassCache: true });
  const due = allPosts.filter(
    (p) =>
      p.status === "scheduled" &&
      Boolean(p.scheduledAt) &&
      new Date(p.scheduledAt).getTime() <= now.getTime()
  );

  const published: PostRecord[] = [];
  for (const post of due) {
    const updated = await postsRepository.update(post.id, {
      status: "published",
      publishedAt: post.scheduledAt || now.toISOString(),
      expectedVersion: post.version,
    });
    published.push(updated);
    await auditLogsRepository.recordEvent({
      actorUserId: "scheduler",
      action: "POST_SCHEDULED_PUBLISHED",
      entityType: "Posts",
      entityId: updated.id,
      summary: `Auto-published scheduled post "${updated.title}".`,
      requestId: "",
    });
  }
  return published;
}

// --- Pages ---

export async function createPageWithDoc(
  ctx: AuthenticatedUserContext,
  payload: {
    title: string;
    slug?: string;
    content?: BlogContentDocument;
    featuredMediaId?: string;
    parentPageId?: string;
    template?: string;
    menuOrder?: number;
    status?: "draft" | "published" | "scheduled" | "archived";
    canonicalUrl?: string;
    seoTitle?: string;
    seoDescription?: string;
    ogMediaId?: string;
    robotsIndex?: boolean;
    robotsFollow?: boolean;
  }
): Promise<PageRecord> {
  if (!hasPermission(ctx, "pages", "create")) {
    throw new AuthorizationError(403, "Missing permission pages:create.");
  }

  const desiredStatus = payload.status ?? "draft";
  if (desiredStatus === "published" && !hasPermission(ctx, "pages", "publish")) {
    throw new AuthorizationError(403, "Missing permission pages:publish.");
  }

  if (payload.parentPageId) {
    const parent = await pagesRepository.findByKey(payload.parentPageId, { bypassCache: true });
    if (!parent) {
      throw new ContentValidationError(`Parent page not found: ${payload.parentPageId}`);
    }
  }

  const slug = slugify(payload.slug || payload.title);
  if (!slug) {
    throw new ContentValidationError("A valid page title or slug is required.");
  }

  const { pagesFolder } = await getContentFolderIds();
  const { documentId, deserialized } = await createContentDocument({
    title: payload.title,
    targetFolderId: pagesFolder,
    initialContent: payload.content,
  });

  try {
    const created = await pagesRepository.create({
      title: payload.title,
      slug,
      contentDocId: documentId,
      featuredMediaId: payload.featuredMediaId ?? "",
      parentPageId: payload.parentPageId ?? "",
      template: payload.template ?? "default",
      menuOrder: payload.menuOrder ?? 0,
      status: desiredStatus,
      authorId: ctx.user.id,
      publishedAt: desiredStatus === "published" ? new Date().toISOString() : "",
      canonicalUrl: payload.canonicalUrl ?? "",
      seoTitle: payload.seoTitle ?? "",
      seoDescription: payload.seoDescription ?? "",
      ogMediaId: payload.ogMediaId ?? "",
      robotsIndex: payload.robotsIndex ?? true,
      robotsFollow: payload.robotsFollow ?? true,
    });

    await Promise.all([
      saveContentSnapshot({
        entityType: "page",
        entityId: created.id,
        version: created.version,
        title: created.title,
        savedBy: ctx.user.email,
        content: deserialized.document,
      }).catch(() => null),
      auditLogsRepository.recordEvent({
        actorUserId: ctx.user.id,
        action: "PAGE_CREATED",
        entityType: "Pages",
        entityId: created.id,
        summary: `Created page "${created.title}" (${created.status}).`,
        requestId: "",
      }),
    ]);

    return created;
  } catch (error) {
    await trashDriveFile(documentId).catch(() => undefined);
    throw error;
  }
}

export async function updatePageWithDoc(
  ctx: AuthenticatedUserContext,
  id: string,
  payload: {
    title?: string;
    slug?: string;
    content?: BlogContentDocument;
    featuredMediaId?: string;
    parentPageId?: string;
    template?: string;
    menuOrder?: number;
    status?: "draft" | "published" | "scheduled" | "archived";
    canonicalUrl?: string;
    seoTitle?: string;
    seoDescription?: string;
    ogMediaId?: string;
    robotsIndex?: boolean;
    robotsFollow?: boolean;
    expectedVersion: number;
    saveSnapshot?: boolean;
  }
): Promise<PageRecord> {
  const existing = await pagesRepository.findByKey(id, { bypassCache: true });
  if (!existing) {
    throw new ContentValidationError(`Page not found: ${id}`);
  }

  if (!hasPermission(ctx, "pages", "edit", existing.authorId)) {
    throw new AuthorizationError(403, "Missing permission pages:edit.");
  }

  if (payload.status === "published" && existing.status !== "published" && !hasPermission(ctx, "pages", "publish")) {
    throw new AuthorizationError(403, "Missing permission pages:publish.");
  }

  if (payload.parentPageId === id) {
    throw new ContentValidationError("A page cannot be its own parent.");
  }

  let snapshotContent: BlogContentDocument | undefined;
  if (payload.content) {
    const updatedDoc = await writeContentDocument(existing.contentDocId, payload.content);
    snapshotContent = updatedDoc.document;
  }

  const nextStatus = payload.status ?? existing.status;
  const updated = await pagesRepository.update(id, {
    title: payload.title,
    slug: payload.slug ? slugify(payload.slug) : undefined,
    featuredMediaId: payload.featuredMediaId,
    parentPageId: payload.parentPageId,
    template: payload.template,
    menuOrder: payload.menuOrder,
    status: nextStatus,
    publishedAt:
      nextStatus === "published" && !existing.publishedAt
        ? new Date().toISOString()
        : existing.publishedAt,
    canonicalUrl: payload.canonicalUrl,
    seoTitle: payload.seoTitle,
    seoDescription: payload.seoDescription,
    ogMediaId: payload.ogMediaId,
    robotsIndex: payload.robotsIndex,
    robotsFollow: payload.robotsFollow,
    expectedVersion: payload.expectedVersion,
  });

  if (payload.saveSnapshot && snapshotContent) {
    await saveContentSnapshot({
      entityType: "page",
      entityId: updated.id,
      version: updated.version,
      title: updated.title,
      savedBy: ctx.user.email,
      content: snapshotContent,
    }).catch(() => null);
  }

  await auditLogsRepository.recordEvent({
    actorUserId: ctx.user.id,
    action: "PAGE_UPDATED",
    entityType: "Pages",
    entityId: updated.id,
    summary: `Updated page "${updated.title}" (v${updated.version}).`,
    requestId: "",
  });

  return updated;
}

export async function deletePageWithDoc(
  ctx: AuthenticatedUserContext,
  id: string
): Promise<void> {
  const existing = await pagesRepository.findByKey(id, { bypassCache: true });
  if (!existing) {
    throw new ContentValidationError(`Page not found: ${id}`);
  }

  if (!hasPermission(ctx, "pages", "delete", existing.authorId)) {
    throw new AuthorizationError(403, "Missing permission pages:delete.");
  }

  await pagesRepository.deleteByKey(id);
  await Promise.all([
    trashDriveFile(existing.contentDocId).catch(() => undefined),
    auditLogsRepository.recordEvent({
      actorUserId: ctx.user.id,
      action: "PAGE_DELETED",
      entityType: "Pages",
      entityId: id,
      summary: `Deleted page "${existing.title}" and moved Doc ${existing.contentDocId} to Trash.`,
      requestId: "",
    }),
  ]);
}

// --- Categories & Tags ---

export async function createCategory(
  ctx: AuthenticatedUserContext,
  input: {
    name: string;
    slug?: string;
    description?: string;
    parentCategoryId?: string;
    seoTitle?: string;
    seoDescription?: string;
  }
): Promise<CategoryRecord> {
  if (!hasPermission(ctx, "categories", "create")) {
    throw new AuthorizationError(403, "Missing permission categories:create.");
  }

  if (input.parentCategoryId) {
    const parent = await categoriesRepository.findByKey(input.parentCategoryId, { bypassCache: true });
    if (!parent) {
      throw new ContentValidationError(`Parent category not found: ${input.parentCategoryId}`);
    }
  }

  const slug = slugify(input.slug || input.name);
  if (!slug) throw new ContentValidationError("Invalid category slug.");

  return categoriesRepository.create({
    name: input.name,
    slug,
    description: input.description ?? "",
    parentCategoryId: input.parentCategoryId ?? "",
    seoTitle: input.seoTitle ?? "",
    seoDescription: input.seoDescription ?? "",
    status: "active",
  });
}

export async function createTag(
  ctx: AuthenticatedUserContext,
  input: {
    name: string;
    slug?: string;
    description?: string;
    seoTitle?: string;
    seoDescription?: string;
  }
): Promise<TagRecord> {
  if (!hasPermission(ctx, "tags", "create")) {
    throw new AuthorizationError(403, "Missing permission tags:create.");
  }

  const slug = slugify(input.slug || input.name);
  if (!slug) throw new ContentValidationError("Invalid tag slug.");

  return tagsRepository.create({
    name: input.name,
    slug,
    description: input.description ?? "",
    seoTitle: input.seoTitle ?? "",
    seoDescription: input.seoDescription ?? "",
    status: "active",
  });
}
