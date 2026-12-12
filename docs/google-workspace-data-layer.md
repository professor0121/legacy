# Google Workspace Data Layer Architecture (Phase 2)

## 1. Architecture Diagram

```text
+-------------------------------------------------------------------------+
|                        Next.js Server Application                       |
|  Route Handlers / Server Actions / RSC                                  |
|    │                                                                    |
|    ▼                                                                    |
|  Services (Content, Integrity, Backup, Provisioning)                    |
|    ├── Bounded Public TTL Cache (explicit write invalidation)           |
|    ├── Single-Writer Queue (per tab mutex) + Optimistic Concurrency     |
|    ▼                                                                    |
|  Typed Repositories (src/repositories/*) + Zod Schemas (src/schemas/*)  |
|    ├── Header-mapped column binding (immune to column reordering)       |
|    ├── UUID v4 record IDs (never row numbers)                           |
|    └── Spreadsheet formula-injection escaping (=, +, -, @, \t, \r)      |
|    │                                                                    |
|    ▼                                                                    |
|  Google Workspace Clients (OAuth2 / Service Account + Retry/Backoff)    |
+----+-------------------------------+-------------------------------+----+
     │                               │                               │
     ▼                               ▼                               ▼
+--------------------+     +--------------------+     +--------------------+
| Google Sheets API  |     |  Google Docs API   |     |  Google Drive API  |
| (21 Versioned Tabs)|     | (Canonical Bodies) |     | (Folders & Media)  |
+--------------------+     +--------------------+     +--------------------+
```

---

## 2. Workbook Tab & Column Specification (Schema v1.0.0)

Every record tab uses a collision-resistant **UUID v4** `id` column (never spreadsheet row numbers) and optimistic concurrency via an integer `version` column on mutable content/user/taxonomy records.

| Tab | Key Columns |
|---|---|
| `Posts` | `id`, `title`, `slug`, `excerpt`, `contentDocId`, `featuredMediaId`, `galleryMediaIds`, `categoryIds`, `tagIds`, `authorId`, `status`, `visibility`, `publishedAt`, `scheduledAt`, `createdAt`, `updatedAt`, `readingTime`, `allowComments`, `isFeatured`, `canonicalUrl`, `seoTitle`, `seoDescription`, `seoKeywords`, `ogMediaId`, `robotsIndex`, `robotsFollow`, `structuredDataJson`, `version` |
| `Pages` | `id`, `title`, `slug`, `contentDocId`, `featuredMediaId`, `parentPageId`, `template`, `menuOrder`, `status`, `authorId`, `publishedAt`, `createdAt`, `updatedAt`, `canonicalUrl`, `seoTitle`, `seoDescription`, `ogMediaId`, `robotsIndex`, `robotsFollow`, `version` |
| `Categories` | `id`, `name`, `slug`, `description`, `parentCategoryId`, `mediaId`, `seoTitle`, `seoDescription`, `status`, `createdAt`, `updatedAt`, `version` |
| `Tags` | `id`, `name`, `slug`, `description`, `seoTitle`, `seoDescription`, `status`, `createdAt`, `updatedAt`, `version` |
| `PostCategories` | `id`, `postId`, `categoryId`, `createdAt` |
| `PostTags` | `id`, `postId`, `tagId`, `createdAt` |
| `Media` | `id`, `driveFileId`, `fileName`, `originalName`, `mimeType`, `sizeBytes`, `width`, `height`, `altText`, `title`, `caption`, `description`, `uploadedBy`, `createdAt`, `updatedAt`, `visibility`, `storageFolderId`, `checksum`, `version` |
| `Users` | `id`, `email`, `displayName`, `avatarDriveFileId`, `bio`, `roleIds`, `status`, `authProvider`, `sessionVersion`, `createdAt`, `updatedAt`, `version` *(Never stores passwords, OAuth secrets, refresh tokens, or OTP secrets)* |
| `Roles` | `id`, `name`, `permissionsJson`, `description`, `isSystemRole`, `updatedAt`, `version` |
| `Comments` | `id`, `postId`, `parentCommentId`, `authorUserId`, `guestName`, `guestEmail`, `body`, `status`, `createdAt`, `updatedAt`, `version` |
| `Notifications` | `id`, `recipientUserId`, `type`, `title`, `message`, `targetUrl`, `isRead`, `createdAt` |
| `Redirects` | `id`, `sourcePath`, `destinationUrl`, `statusCode`, `isActive`, `updatedAt`, `version` |
| `SiteSettings` | `key`, `valueJson`, `updatedAt`, `updatedBy` |
| `SEOSettings` | `key`, `valueJson`, `updatedAt`, `updatedBy` |
| `ThemeSettings` | `key`, `valueJson`, `updatedAt`, `updatedBy` |
| `EmailSettings` | `key`, `valueJson`, `updatedAt`, `updatedBy` *(Non-secret config only; SMTP password stays in env/secret manager)* |
| `IntegrationSettings` | `key`, `valueJson`, `updatedAt`, `updatedBy` *(Non-secret config/status only)* |
| `NavigationSettings` | `key`, `valueJson`, `updatedAt`, `updatedBy` |
| `AuditLogs` | `id`, `actorUserId`, `action`, `entityType`, `entityId`, `summary`, `createdAt`, `requestId` |
| `IntegrationLogs` | `id`, `integrationName`, `action`, `status`, `message`, `createdAt` |
| `SchemaMigrations` | `version`, `name`, `checksum`, `appliedAt`, `notes` |

---

## 3. Relationship Matrix & ID Strategy

| Relationship | Cardinality | Reference Column(s) | Validation Rule |
|---|---|---|---|
| `Users` → `Posts` / `Pages` | 1 : N | `authorId` | Must reference an existing `Users.id` |
| `Posts` ↔ `Categories` | M : N | `Posts.categoryIds` + `PostCategories` | Every ID must exist in `Categories.id` |
| `Posts` ↔ `Tags` | M : N | `Posts.tagIds` + `PostTags` | Every ID must exist in `Tags.id` |
| `Posts`/`Pages` → `Google Docs` | 1 : 1 | `contentDocId` | Unique per post/page; verified against Docs API |
| `Posts`/`Pages`/`Categories` → `Media` | N : 1 / M : N | `featuredMediaId`, `ogMediaId`, `galleryMediaIds`, `mediaId` | Every ID must exist in `Media.id` |
| `Categories` → `Categories` | 1 : N (tree) | `parentCategoryId` | Must exist & cannot self-reference or cycle |
| `Pages` → `Pages` | 1 : N (tree) | `parentPageId` | Must exist & cannot self-reference or cycle |
| `Posts` → `Comments` | 1 : N | `Comments.postId` | Must exist in `Posts.id` |
| `Comments` → `Comments` | 1 : N | `Comments.parentCommentId` | Must exist in `Comments.id` |
| `Users` → `Notifications` | 1 : N | `Notifications.recipientUserId` | Must exist in `Users.id` |
| `Media` → `Drive File` | 1 : 1 | `Media.driveFileId` | Stable Drive file ID |

Google Sheets does not enforce foreign keys or cross-service transactions. Referential checks run in the service/repository layer before writes, and `IntegrityService` detects orphaned Docs, orphaned Drive files, missing references, and duplicate slugs.

---

## 4. Google Docs Content Serialization Contract

Canonical long-form content uses a versioned block AST (`BlogContentDocument`):
- Supported block types: `paragraph`, `heading` (levels 1–6), `bulletList`, `orderedList`, `blockquote`, `codeBlock`, `image`, `embed`, `pdfDownload`, `divider`.
- Inline runs support `bold`, `italic`, `code`, `strikethrough`, and `link` (`href`).
- **Serialization (`serializeContentToDocsRequests`)**:
  - Clears existing document body (indices `1 .. endIndex - 1` when `endIndex > 2`), then emits deterministic `insertText`, `updateParagraphStyle`, `updateTextStyle`, and `createParagraphBullets` requests.
  - Non-native blocks (`codeBlock`, `embed`, `pdfDownload`, `divider`, `image`) serialize with structured human-readable markers (`[block:code lang=ts]`, `[block:image mediaId=... alt="..."]`, etc.) so both Google Docs editing and TipTap reconstruction preserve semantic fidelity without data loss.
- **Deserialization (`deserializeDocsToContent`)**:
  - Reconstructs `BlogContentDocument` from `document.body.content`, extracting headings for Table of Contents, word count, reading time (`200 wpm`), and warnings for any unsupported native Docs elements (e.g., complex tables/drawings preserved safely as plain text or flagged).

---

## 5. Google Drive Folder & Permission Plan

```text
<GOOGLE_DRIVE_ROOT_FOLDER_ID>/
├── Media/
│   ├── Images/     (Managed public/private image assets)
│   ├── PDFs/       (Managed downloadable PDFs)
│   ├── Videos/     (Managed video assets)
│   └── Other/      (Other allowed files)
├── Content/
│   ├── Posts/      (Google Docs linked via Posts.contentDocId)
│   └── Pages/      (Google Docs linked via Pages.contentDocId)
├── Backups/        (Timestamped JSON workbook + Docs + manifest exports)
└── Exports/        (On-demand content/audit exports)
```

- Folder IDs are resolved idempotently during setup and persisted in `SiteSettings` (`drive_folders`) so runtime lookups never rely on folder names alone.
- All subfolders remain private by default; only explicitly public media files receive file-level reader permissions when published in Phase 5.

---

## 6. Retry, Cache, Concurrency, and Backup Strategy

- **Retry**: Truncated exponential backoff with jitter (`withGoogleRetry`) for HTTP `429`, `403` rate limits, `5xx`, and transient socket errors.
- **Caching**: Bounded in-memory LRU TTL cache (`MemoryCache`) for public reads (`PUBLIC_CACHE_TTL_SECONDS`, max 500 entries) with explicit prefix invalidation on every repository write. Admin/private reads bypass shared public cache.
- **Concurrency**: Single-writer per-tab in-process async mutex (`withWriteLock`) paired with optimistic concurrency (`version` column check + increment on every update).
- **Backup & Restore**: `BackupService.exportWorkspaceBackup()` snapshots all 21 Sheets tabs, linked Docs AST/raw metadata, and Drive folder manifests into a versioned JSON archive stored in Drive `Backups/`. Restore validates schema version and replays rows using `updateSheetRange` / `appendSheetRow`.

---

## 7. Architectural Guardrails & Migration Thresholds

Migrate from Google Sheets/Docs to a dedicated relational database (with explicit user approval) if any of the following sustained thresholds are exceeded:
1. **Row volume**: Any primary tab exceeds **10,000 rows** or total workbook cells exceed **2,000,000**.
2. **Write concurrency**: Sustained writes exceed **10 writes/minute** across editors/comments.
3. **API quota pressure**: Google Sheets/Docs read/write quota utilization regularly exceeds **70%** of per-minute project limits despite bounded caching.
4. **Query complexity**: Full-text search, multi-join filtering, or analytics latency consistently exceeds **1,500 ms** on cache misses.
