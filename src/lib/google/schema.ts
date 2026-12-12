import { createHash } from "node:crypto";
import {
  WORKBOOK_SCHEMA_VERSION,
  type RequiredSheetTab,
} from "@/lib/google/workspace.config";

export interface SheetTabSchema {
  tab: RequiredSheetTab;
  columns: readonly string[];
  primaryKey: string;
}

export const WORKBOOK_SCHEMA: Record<RequiredSheetTab, SheetTabSchema> = {
  Posts: {
    tab: "Posts",
    primaryKey: "id",
    columns: [
      "id",
      "title",
      "slug",
      "excerpt",
      "contentDocId",
      "featuredMediaId",
      "galleryMediaIds",
      "categoryIds",
      "tagIds",
      "authorId",
      "status",
      "visibility",
      "publishedAt",
      "scheduledAt",
      "createdAt",
      "updatedAt",
      "readingTime",
      "allowComments",
      "isFeatured",
      "canonicalUrl",
      "seoTitle",
      "seoDescription",
      "seoKeywords",
      "ogMediaId",
      "robotsIndex",
      "robotsFollow",
      "structuredDataJson",
      "version",
    ],
  },
  Pages: {
    tab: "Pages",
    primaryKey: "id",
    columns: [
      "id",
      "title",
      "slug",
      "contentDocId",
      "featuredMediaId",
      "parentPageId",
      "template",
      "menuOrder",
      "status",
      "authorId",
      "publishedAt",
      "createdAt",
      "updatedAt",
      "canonicalUrl",
      "seoTitle",
      "seoDescription",
      "ogMediaId",
      "robotsIndex",
      "robotsFollow",
      "version",
    ],
  },
  Categories: {
    tab: "Categories",
    primaryKey: "id",
    columns: [
      "id",
      "name",
      "slug",
      "description",
      "parentCategoryId",
      "mediaId",
      "seoTitle",
      "seoDescription",
      "status",
      "createdAt",
      "updatedAt",
      "version",
    ],
  },
  Tags: {
    tab: "Tags",
    primaryKey: "id",
    columns: [
      "id",
      "name",
      "slug",
      "description",
      "seoTitle",
      "seoDescription",
      "status",
      "createdAt",
      "updatedAt",
      "version",
    ],
  },
  PostCategories: {
    tab: "PostCategories",
    primaryKey: "id",
    columns: ["id", "postId", "categoryId", "createdAt"],
  },
  PostTags: {
    tab: "PostTags",
    primaryKey: "id",
    columns: ["id", "postId", "tagId", "createdAt"],
  },
  Media: {
    tab: "Media",
    primaryKey: "id",
    columns: [
      "id",
      "driveFileId",
      "fileName",
      "originalName",
      "mimeType",
      "sizeBytes",
      "width",
      "height",
      "altText",
      "title",
      "caption",
      "description",
      "uploadedBy",
      "createdAt",
      "updatedAt",
      "visibility",
      "storageFolderId",
      "checksum",
      "version",
    ],
  },
  Users: {
    tab: "Users",
    primaryKey: "id",
    columns: [
      "id",
      "email",
      "displayName",
      "avatarDriveFileId",
      "bio",
      "roleIds",
      "status",
      "authProvider",
      "sessionVersion",
      "createdAt",
      "updatedAt",
      "version",
    ],
  },
  Roles: {
    tab: "Roles",
    primaryKey: "id",
    columns: ["id", "name", "permissionsJson", "description", "isSystemRole", "updatedAt", "version"],
  },
  Comments: {
    tab: "Comments",
    primaryKey: "id",
    columns: [
      "id",
      "postId",
      "parentCommentId",
      "authorUserId",
      "guestName",
      "guestEmail",
      "body",
      "status",
      "createdAt",
      "updatedAt",
      "version",
    ],
  },
  Notifications: {
    tab: "Notifications",
    primaryKey: "id",
    columns: ["id", "recipientUserId", "type", "title", "message", "targetUrl", "isRead", "createdAt"],
  },
  Redirects: {
    tab: "Redirects",
    primaryKey: "id",
    columns: ["id", "sourcePath", "destinationUrl", "statusCode", "isActive", "updatedAt", "version"],
  },
  SiteSettings: {
    tab: "SiteSettings",
    primaryKey: "key",
    columns: ["key", "valueJson", "updatedAt", "updatedBy"],
  },
  SEOSettings: {
    tab: "SEOSettings",
    primaryKey: "key",
    columns: ["key", "valueJson", "updatedAt", "updatedBy"],
  },
  ThemeSettings: {
    tab: "ThemeSettings",
    primaryKey: "key",
    columns: ["key", "valueJson", "updatedAt", "updatedBy"],
  },
  EmailSettings: {
    tab: "EmailSettings",
    primaryKey: "key",
    columns: ["key", "valueJson", "updatedAt", "updatedBy"],
  },
  IntegrationSettings: {
    tab: "IntegrationSettings",
    primaryKey: "key",
    columns: ["key", "valueJson", "updatedAt", "updatedBy"],
  },
  NavigationSettings: {
    tab: "NavigationSettings",
    primaryKey: "key",
    columns: ["key", "valueJson", "updatedAt", "updatedBy"],
  },
  AuditLogs: {
    tab: "AuditLogs",
    primaryKey: "id",
    columns: [
      "id",
      "actorUserId",
      "action",
      "entityType",
      "entityId",
      "summary",
      "createdAt",
      "requestId",
    ],
  },
  IntegrationLogs: {
    tab: "IntegrationLogs",
    primaryKey: "id",
    columns: ["id", "integrationName", "action", "status", "message", "createdAt"],
  },
  SchemaMigrations: {
    tab: "SchemaMigrations",
    primaryKey: "version",
    columns: ["version", "name", "checksum", "appliedAt", "notes"],
  },
};

export function getWorkbookSchemaChecksum(): string {
  const payload = JSON.stringify(
    Object.values(WORKBOOK_SCHEMA).map((item) => ({
      tab: item.tab,
      columns: item.columns,
    }))
  );
  return createHash("sha256").update(payload).digest("hex").slice(0, 16);
}

export interface TabValidationIssue {
  tab: RequiredSheetTab;
  issueType: "missing_tab" | "missing_columns" | "unexpected_columns";
  details: string[];
}

export interface WorkbookValidationResult {
  valid: boolean;
  schemaVersion: string;
  missingTabs: RequiredSheetTab[];
  tabIssues: TabValidationIssue[];
  checkedTabs: number;
}

export function validateTabHeaders(
  tab: RequiredSheetTab,
  actualHeaders: string[]
): TabValidationIssue[] {
  const expected = WORKBOOK_SCHEMA[tab].columns;
  const actualSet = new Set(actualHeaders.map((h) => h.trim()).filter(Boolean));
  const expectedSet = new Set(expected);

  const missingColumns = expected.filter((col) => !actualSet.has(col));
  const unexpectedColumns = Array.from(actualSet).filter((col) => !expectedSet.has(col));

  const issues: TabValidationIssue[] = [];
  if (missingColumns.length > 0) {
    issues.push({ tab, issueType: "missing_columns", details: missingColumns });
  }
  if (unexpectedColumns.length > 0) {
    issues.push({ tab, issueType: "unexpected_columns", details: unexpectedColumns });
  }
  return issues;
}

export function getSchemaVersion(): string {
  return WORKBOOK_SCHEMA_VERSION;
}
