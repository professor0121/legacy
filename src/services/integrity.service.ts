import "server-only";
import { listFilesInFolder } from "@/lib/google/drive.client";
import { postsRepository } from "@/repositories/posts.repository";
import { pagesRepository } from "@/repositories/pages.repository";
import { categoriesRepository, tagsRepository } from "@/repositories/taxonomy.repository";
import { mediaRepository } from "@/repositories/media.repository";
import { usersRepository } from "@/repositories/users.repository";
import { siteSettingsRepository } from "@/repositories/settings.repository";

export type IntegritySeverity = "error" | "warning";

export interface IntegrityIssue {
  severity: IntegritySeverity;
  code:
    | "DUPLICATE_SLUG"
    | "MISSING_REFERENCE"
    | "CYCLIC_PARENT"
    | "ORPHAN_DOC"
    | "ORPHAN_DRIVE_FILE";
  entityType: string;
  entityId: string;
  message: string;
}

export interface IntegrityReport {
  healthy: boolean;
  checkedAt: string;
  issueCount: number;
  issues: IntegrityIssue[];
  counts: {
    posts: number;
    pages: number;
    categories: number;
    tags: number;
    media: number;
    users: number;
  };
}

function detectSlugDuplicates(
  items: Array<{ id: string; slug: string }>,
  entityType: string
): IntegrityIssue[] {
  const seen = new Map<string, string>();
  const issues: IntegrityIssue[] = [];
  for (const item of items) {
    const existingId = seen.get(item.slug);
    if (existingId) {
      issues.push({
        severity: "error",
        code: "DUPLICATE_SLUG",
        entityType,
        entityId: item.id,
        message: `Slug "${item.slug}" duplicates record ${existingId}.`,
      });
    } else {
      seen.set(item.slug, item.id);
    }
  }
  return issues;
}

export async function runWorkspaceIntegrityCheck(
  spreadsheetId?: string
): Promise<IntegrityReport> {
  const [posts, pages, categories, tags, media, users, driveFolders] = await Promise.all([
    postsRepository.listAll({ bypassCache: true, spreadsheetId }),
    pagesRepository.listAll({ bypassCache: true, spreadsheetId }),
    categoriesRepository.listAll({ bypassCache: true, spreadsheetId }),
    tagsRepository.listAll({ bypassCache: true, spreadsheetId }),
    mediaRepository.listAll({ bypassCache: true, spreadsheetId }),
    usersRepository.listAll({ bypassCache: true, spreadsheetId }),
    siteSettingsRepository.getJson<Record<string, string>>("drive_folders", {
      bypassCache: true,
      spreadsheetId,
    }),
  ]);

  const issues: IntegrityIssue[] = [];

  issues.push(...detectSlugDuplicates(posts, "Posts"));
  issues.push(...detectSlugDuplicates(pages, "Pages"));
  issues.push(...detectSlugDuplicates(categories, "Categories"));
  issues.push(...detectSlugDuplicates(tags, "Tags"));

  const userIds = new Set(users.map((u) => u.id));
  const categoryIds = new Set(categories.map((c) => c.id));
  const tagIds = new Set(tags.map((t) => t.id));
  const mediaIds = new Set(media.map((m) => m.id));
  const pageIds = new Set(pages.map((p) => p.id));

  for (const post of posts) {
    if (!userIds.has(post.authorId)) {
      issues.push({
        severity: "error",
        code: "MISSING_REFERENCE",
        entityType: "Posts",
        entityId: post.id,
        message: `Post "${post.title}" references missing authorId ${post.authorId}.`,
      });
    }
    if (post.featuredMediaId && !mediaIds.has(post.featuredMediaId)) {
      issues.push({
        severity: "warning",
        code: "MISSING_REFERENCE",
        entityType: "Posts",
        entityId: post.id,
        message: `Post "${post.title}" references missing featuredMediaId ${post.featuredMediaId}.`,
      });
    }
    for (const catId of post.categoryIds) {
      if (!categoryIds.has(catId)) {
        issues.push({
          severity: "error",
          code: "MISSING_REFERENCE",
          entityType: "Posts",
          entityId: post.id,
          message: `Post "${post.title}" references missing categoryId ${catId}.`,
        });
      }
    }
    for (const tagId of post.tagIds) {
      if (!tagIds.has(tagId)) {
        issues.push({
          severity: "error",
          code: "MISSING_REFERENCE",
          entityType: "Posts",
          entityId: post.id,
          message: `Post "${post.title}" references missing tagId ${tagId}.`,
        });
      }
    }
  }

  for (const page of pages) {
    if (!userIds.has(page.authorId)) {
      issues.push({
        severity: "error",
        code: "MISSING_REFERENCE",
        entityType: "Pages",
        entityId: page.id,
        message: `Page "${page.title}" references missing authorId ${page.authorId}.`,
      });
    }
    if (page.parentPageId) {
      if (page.parentPageId === page.id) {
        issues.push({
          severity: "error",
          code: "CYCLIC_PARENT",
          entityType: "Pages",
          entityId: page.id,
          message: `Page "${page.title}" cannot be its own parent.`,
        });
      } else if (!pageIds.has(page.parentPageId)) {
        issues.push({
          severity: "error",
          code: "MISSING_REFERENCE",
          entityType: "Pages",
          entityId: page.id,
          message: `Page "${page.title}" references missing parentPageId ${page.parentPageId}.`,
        });
      }
    }
  }

  for (const cat of categories) {
    if (cat.parentCategoryId) {
      if (cat.parentCategoryId === cat.id) {
        issues.push({
          severity: "error",
          code: "CYCLIC_PARENT",
          entityType: "Categories",
          entityId: cat.id,
          message: `Category "${cat.name}" cannot be its own parent.`,
        });
      } else if (!categoryIds.has(cat.parentCategoryId)) {
        issues.push({
          severity: "error",
          code: "MISSING_REFERENCE",
          entityType: "Categories",
          entityId: cat.id,
          message: `Category "${cat.name}" references missing parentCategoryId ${cat.parentCategoryId}.`,
        });
      }
    }
  }

  // Detect orphan Google Docs in Content/Posts and Content/Pages folders if provisioned
  const knownDocIds = new Set([
    ...posts.map((p) => p.contentDocId),
    ...pages.map((p) => p.contentDocId),
  ]);
  for (const folderKey of ["contentPosts", "contentPages"] as const) {
    const folderId = driveFolders?.[folderKey];
    if (!folderId) continue;
    const docsInFolder = await listFilesInFolder(folderId, {
      mimeType: "application/vnd.google-apps.document",
      pageSize: 100,
    });
    for (const docFile of docsInFolder) {
      if (docFile.id && !knownDocIds.has(docFile.id)) {
        issues.push({
          severity: "warning",
          code: "ORPHAN_DOC",
          entityType: "GoogleDocs",
          entityId: docFile.id,
          message: `Orphan Google Doc "${docFile.name ?? docFile.id}" in ${folderKey} has no owning Post or Page row.`,
        });
      }
    }
  }

  return {
    healthy: issues.filter((i) => i.severity === "error").length === 0,
    checkedAt: new Date().toISOString(),
    issueCount: issues.length,
    issues,
    counts: {
      posts: posts.length,
      pages: pages.length,
      categories: categories.length,
      tags: tags.length,
      media: media.length,
      users: users.length,
    },
  };
}
