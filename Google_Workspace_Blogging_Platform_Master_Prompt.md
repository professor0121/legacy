# MASTER PROJECT PROMPT — Production-Ready Blogging Platform Using Google Workspace as the Data Layer

## 1. Role and Development Standards

Act as a Senior Full-Stack Architect, Next.js Engineer, Google Workspace API Specialist, UI/UX Designer, SEO Engineer, and Application Security Engineer.

Build a production-oriented, modular blogging platform with a custom WordPress-like Content Management System. Google Sheets, Google Docs, and Google Drive are the persistent content/data layer. Do not use Payload CMS or any traditional database.

The application must provide administrative control over website content, pages, media, users, roles, permissions, SEO, integrations, email, notifications, and global website settings. The custom Next.js admin dashboard communicates with Google Workspace APIs through secure server-side services.

### Core principles

- Production-ready, maintainable, reusable, and scalable code.
- Strict TypeScript throughout the application.
- Component-driven architecture.
- Separation of concerns.
- Reusable hooks, services, utilities, and UI components.
- Server-side rendering wherever appropriate.
- Secure-by-default architecture.
- Responsive and accessible interfaces.
- No unnecessary code duplication.
- No hardcoded credentials or configuration.
- Every major feature must have tests.
- Never implement fake or placeholder functionality while claiming it is complete.

---

## 2. Technology Stack

Use the following technology stack.

| Layer | Technology |
|---|---|
| Framework | Next.js App Router |
| Language | TypeScript (strict mode) |
| Backend / CMS | Custom Next.js CMS (no Payload CMS) |
| Structured data store | Google Sheets API |
| Long-form content store | Google Docs API |
| File and media storage | Google Drive API |
| Data access layer | Typed Google Workspace repository/services |
| Authentication | Google OAuth 2.0 for trusted admin/editor accounts; optional external identity provider for public accounts |
| Styling | Tailwind CSS |
| UI components | shadcn/ui |
| Icons | Lucide React |
| Illustrations | Custom SVG components / SVG icon library |
| Server state | TanStack Query |
| Client state | Zustand |
| Form management | React Hook Form |
| Validation | Zod |
| Authentication | Google OAuth 2.0 for trusted staff; optional external identity provider for public accounts |
| Email | Nodemailer / SMTP |
| Media storage | Google Drive (development and production) |
| Optional local development cache | Temporary filesystem only; never the source of truth |
| Image processing | Sharp |
| Testing | Vitest + Playwright |
| Code quality | ESLint + Prettier |
| API | Next.js Route Handlers / Server Actions + Google Workspace APIs |
| Deployment | Production-compatible Node.js hosting |

### React hooks requirements

Use React hooks appropriately:

- useState
- useEffect
- useMemo
- useCallback
- useRef
- useContext
- useReducer
- Custom hooks

Use TanStack Query for client-side asynchronous server data, caching, queries, mutations, invalidation, and optimistic updates where appropriate.

Use Zustand for shared client-side state, such as:
- Theme preferences
- Sidebar state
- Dashboard UI preferences
- Client-side filters
- Temporary UI state

Do not duplicate server data unnecessarily between TanStack Query and Zustand.

Prefer React Server Components and server-side data fetching for public pages. Use Client Components only when interactivity is required.

---

## 3. Application Architecture

Build one integrated Next.js application containing:

1. Public blogging website.
2. Custom Next.js CMS backend connected to Google Workspace APIs.
3. Administrative dashboard.
4. Authentication and authorization system.
5. Media management system.
6. SEO management system.
7. Email and notification system.
8. External integrations.
9. System configuration and monitoring.

Use modular architecture. Do not put the entire application inside a single file.

### Suggested folder structure

```text
blog-platform/
│
├── src/
│   ├── app/
│   │   ├── (frontend)/
│   │   │   ├── page.tsx
│   │   │   ├── blog/
│   │   │   ├── posts/[slug]/
│   │   │   ├── categories/[slug]/
│   │   │   ├── tags/[slug]/
│   │   │   ├── pages/[slug]/
│   │   │   ├── search/
│   │   │   └── layout.tsx
│   │   │
│   │   ├── (admin)/
│   │   │   └── admin/
│   │   │       ├── layout.tsx
│   │   │       ├── page.tsx
│   │   │       ├── posts/
│   │   │       ├── pages/
│   │   │       ├── media/
│   │   │       ├── users/
│   │   │       └── settings/
│   │   ├── api/
│   │   ├── auth/
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   ├── robots.ts
│   │   └── sitemap.ts
│   │
│   ├── components/
│   │   ├── ui/
│   │   ├── common/
│   │   ├── layout/
│   │   ├── blog/
│   │   ├── media/
│   │   ├── seo/
│   │   └── admin/
│   │
│   ├── schemas/
│   │   ├── post.schema.ts
│   │   ├── page.schema.ts
│   │   ├── user.schema.ts
│   │   └── google-record.schema.ts
│   ├── repositories/
│   │   ├── posts.repository.ts
│   │   ├── pages.repository.ts
│   │   ├── users.repository.ts
│   │   ├── taxonomy.repository.ts
│   │   └── settings.repository.ts
│   ├── services/
│   │   ├── content.service.ts
│   │   ├── media.service.ts
│   │   ├── auth.service.ts
│   │   └── google-workspace.service.ts
│   ├── lib/
│   │   └── google/
│   │       ├── auth.ts
│   │       ├── drive.client.ts
│   │       ├── docs.client.ts
│   │       ├── sheets.client.ts
│   │       └── workspace.config.ts
│   ├── hooks/
│   ├── stores/
│   ├── services/
│   ├── lib/
│   ├── utils/
│   ├── validations/
│   ├── types/
│   ├── providers/
│   ├── config/
│
├── public/
│   ├── icons/
│   └── assets/
│
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── e2e/
│   └── security/
│
├── scripts/
├── docs/
├── .env.example
├── package.json
└── README.md
```

You may adjust this structure when necessary, but preserve modularity and clear boundaries.

---

## 4. Public Website Functionality

Create a professional, modern, responsive blogging website.

### Pages

- Home page
- Blog listing
- Individual blog post
- Static pages
- Category archive
- Tag archive
- Search results
- Author profile
- Contact page
- About page
- Privacy policy
- Terms and conditions
- Custom 404 page

### Blog listing features

- Featured posts
- Latest posts
- Popular posts
- Category filtering
- Tag filtering
- Search
- Pagination
- Sorting
- Responsive post cards
- Featured images
- Reading time
- Author information
- Publication date

### Individual blog features

- Rich text content
- Table of contents
- Featured image
- Image gallery
- Video embedding
- PDF downloads
- Author details
- Related articles
- Social sharing
- Reading progress
- Previous and next articles
- Comments with moderation
- View count

All public content must be fetched through the server-side Google Workspace data layer. Post/page metadata and relationships come from Google Sheets; rich article/page bodies come from their linked Google Docs; media comes from Google Drive. Do not hardcode blog posts or website content.

---

## 5. Complete WordPress-Like Admin Dashboard

Build a powerful CMS administration experience.

The dashboard should provide a sidebar, top navigation, breadcrumbs, notifications, user profile, search, and theme switching.

### Dashboard overview

Display:

- Total posts
- Published posts
- Draft posts
- Scheduled posts
- Total pages
- Total categories
- Total tags
- Total media files
- Total users
- Recent activity
- Recently edited posts
- Popular articles
- Content performance where analytics is configured

### Required admin modules

1. Dashboard
2. Posts
3. Pages
4. Categories
5. Tags
6. Media Library
7. Users
8. Roles and Permissions
9. Comments
10. Navigation Menus
11. SEO Management
12. Site Settings
13. Theme Settings
14. Email Settings
15. Notifications
16. Integrations
17. Redirect Management
18. Audit Logs
19. System Health
20. Backup and Maintenance

### WordPress-style table management

Every major collection must have a professional table/list interface.

Required table functionality:

- View records
- Create records
- Edit records
- Delete records
- View individual record details
- Search
- Sorting
- Pagination
- Column visibility controls
- Filters
- Bulk selection
- Bulk delete
- Bulk status updates
- Export where appropriate
- Row-level action menus
- Confirmation dialogs
- Loading states
- Empty states
- Error states

Use reusable DataTable components with TanStack Table where appropriate.

Never assume that hiding an admin button is sufficient security. Enforce all operations through server-side access control.

---

## 6. Post Management

Create a comprehensive post editor.

### Post fields

- ID
- Title
- Slug
- Excerpt
- Content
- Featured image
- Media gallery
- Categories
- Tags
- Author
- Status
- Visibility
- Published date
- Scheduled date
- Updated date
- Reading time
- Allow comments
- Sticky/featured post
- Canonical URL
- SEO title
- SEO description
- SEO keywords (optional)
- Open Graph image
- Social sharing metadata
- Robots indexing settings
- Structured data settings

### Post editor features

- Rich text editor implemented with a supported editor such as TipTap; persist the canonical article body to the linked Google Doc through the Docs API.
- Draft saving.
- Autosave.
- Preview before publishing.
- Publish/unpublish.
- Schedule publishing.
- Revision history using Google Docs version history and application-level content snapshots where required.
- Restore previous revisions.
- Duplicate post.
- Featured image selection.
- Gallery selection.
- Upload media directly from device.
- Drag-and-drop media.
- SEO preview.
- Slug generation and editing.
- Content validation.

Use a block-based content architecture where suitable so that content remains reusable and extensible.

---

## 7. Pages Management

Provide independent management for static and dynamic pages.

Page fields:

- Title
- Slug
- Content
- Featured image
- Page template
- Parent page
- Menu order
- Status
- Author
- SEO title
- SEO description
- Canonical URL
- Open Graph image
- Robots directives
- Published date
- Updated date

Support page previews, drafts, revisions, publishing, and reusable content blocks.

---

## 8. Categories and Tags

### Categories

- Name
- Slug
- Description
- Parent category
- Category image
- SEO title
- SEO description
- Status

Support nested categories and category archives.

### Tags

- Name
- Slug
- Description
- SEO title
- SEO description
- Status

Support tag assignment and tag archive pages.

Prevent duplicate slugs and handle taxonomy relationships properly.

---

## 9. Complete Media Library

Build a WordPress-style centralized media manager.

### Supported media

- Images: JPG, JPEG, PNG, WebP, AVIF, GIF
- Documents: PDF
- Videos: MP4, WebM, subject to configured upload limits
- SVG: sanitized and restricted to trusted upload workflows

### Media library functionality

- Grid view
- List view
- Search
- Filter by file type
- Sort by date, name, and size
- Upload from device
- Drag and drop upload
- Multiple file upload
- Media preview
- Edit metadata
- Copy media URL
- Delete media
- Bulk delete
- Download files
- File replacement
- Usage/reference information
- Select existing media
- Create and manage galleries
- Featured image selector

### Media metadata

- File name
- Original name
- MIME type
- File size
- Width
- Height
- Alt text
- Title
- Caption
- Description
- Uploaded by
- Upload date
- Storage provider
- Storage key
- Public/private status
- Usage references

### Media storage architecture

Use Google Drive as the canonical media store in both development and production.

- Upload media to a configured Drive folder hierarchy (for example: `/BlogPlatform/Media/Images`, `/Documents`, `/Videos`, `/Other`).
- Store each file's Drive file ID, MIME type, size, checksum where available, dimensions, original name, alt text, visibility, owner/uploader, and created/updated timestamps in the Media sheet.
- Use Drive file IDs as stable references; do not persist temporary download URLs as the only reference.
- Generate or resolve view/download URLs server-side according to the file's sharing policy.
- Keep private media private. Do not make the entire Drive folder public merely to simplify image rendering.
- For public media, explicitly configure the intended Drive sharing permissions and verify that the resulting URL is usable by anonymous visitors. If Drive delivery is unsuitable for high-traffic public media, document the limitation rather than silently switching providers.
- Use resumable uploads for large files and enforce application-level MIME type, extension, and size allowlists.
- Keep OAuth tokens and credentials on the server. Never expose them in browser code.
- Implement a media provider interface so the storage implementation can be replaced later without changing UI components.

Google Drive is file storage, not a CDN. Design caching and image delivery carefully and test real public/private access behavior.

---

## 10. Authentication and Account Security

Implement secure authentication for administrators, editors, authors, and permitted public users without storing passwords or session secrets in Google Sheets. Prefer Google OAuth 2.0 for trusted staff accounts with an explicit email allowlist and role lookup from the Users sheet. If non-Google public accounts are required, use a dedicated identity provider; do not build a password system on top of Sheets.

### Authentication features

- Google OAuth 2.0 login for authorized staff.
- Explicit allowlist for admin/editor/author email addresses.
- Role and account status lookup from the Users sheet.
- Secure server-side session handling with HTTP-only, Secure, SameSite cookies.
- Session expiration and logout.
- Logout from all devices by revoking/rotating the application's session version where supported.
- Optional MFA enforced through the identity provider.
- Optional public-user authentication only through a dedicated identity provider.
- Never store passwords, OAuth refresh tokens, access tokens, OTP secrets, or session tokens in Google Sheets or Google Docs.

### OTP requirements

- Cryptographically secure OTP generation.
- Store OTP hashes, not plaintext OTPs.
- Expiration time.
- Single-use verification.
- Resend cooldown.
- Rate limiting.
- Maximum verification attempts.
- Invalidate previous OTPs when appropriate.
- Prevent account enumeration.
- Prevent brute-force attacks.

Use secure, HTTP-only, Secure, SameSite cookies for session handling. Keep OAuth client secrets and refresh tokens in server-only environment variables or a managed secret store; never put them in Sheets, Docs, Drive files, or client bundles.

Never store passwords or authentication tokens in localStorage.

Do not implement custom password authentication using Google Sheets as a credential store. Delegate identity verification to Google OAuth or a dedicated identity provider; keep application authorization and role mapping in the server-side Users repository.

---

## 11. Role-Based Access Control (RBAC)

Create a granular permission management system.

### Default roles

- Super Admin
- Administrator
- Editor
- Author
- Contributor
- Subscriber

Allow custom roles where practical.

### Permission structure

Permissions must be defined per collection and operation.

| Resource | View | Create | Edit | Delete | Publish |
|---|---|---|---|---|---|
| Posts | Yes | Yes | Yes | Yes | Yes |
| Pages | Yes | Yes | Yes | Yes | Yes |
| Categories | Yes | Yes | Yes | Yes | N/A |
| Tags | Yes | Yes | Yes | Yes | N/A |
| Media | Yes | Yes | Yes | Yes | N/A |
| Users | Yes | Yes | Yes | Yes | N/A |
| Settings | Yes | Yes | Yes | Yes | N/A |

The table represents configurable permissions, not universal grants.

### Permission requirements

- Super Admin has complete access.
- Administrators have configurable administrative permissions.
- Editors can manage permitted content.
- Authors can manage their own permitted posts.
- Contributors can submit drafts without publishing.
- Subscribers cannot access the admin dashboard.
- Permissions must be configurable.
- Support ownership-based access.
- Support collection-level and field-level access.
- Restrict sensitive settings to authorized roles.

Enforce access control in every Next.js Route Handler, Server Action, repository/service method, and media download/upload endpoint. Google Drive/Sheets permissions are not a substitute for application-level authorization.

Add audit logs for sensitive actions.

---

## 12. Complete SEO Management

Build a centralized SEO management system.

### Global SEO configuration

- Website title
- Website description
- Default meta title
- Default meta description
- Default Open Graph image
- Default social metadata
- Website canonical URL
- Robots configuration
- Organization details
- Logo
- Social profile URLs
- Search engine verification codes
- Default structured data

### Individual SEO controls

Every post, page, category, and tag should support appropriate SEO fields.

- SEO title
- Meta description
- Canonical URL
- Open Graph title
- Open Graph description
- Open Graph image
- Twitter/X card metadata
- Robots index/noindex
- Robots follow/nofollow
- Structured data options
- Redirect configuration where appropriate

### Technical SEO

Implement:

- Dynamic metadata using Next.js Metadata API.
- XML sitemap.
- Dynamic sitemap entries.
- Robots.txt.
- Canonical URLs.
- Open Graph tags.
- Twitter cards.
- Breadcrumb structured data.
- Article structured data.
- Organization structured data.
- Website structured data.
- JSON-LD validation.
- Clean URLs.
- Proper heading hierarchy.
- Image alt attributes.
- Pagination metadata.
- Redirect management.
- 404 and 410 handling where appropriate.
- RSS/Atom feed.
- Internal linking.
- Core Web Vitals optimization.

Add an SEO preview in the admin editor.

Never promise a 100% SEO score or guaranteed search ranking. Build according to search engine best practices and test the actual output.

---

## 13. Website Settings and Theme Management

Provide centralized admin-controlled global settings.

### General settings

- Website name
- Website tagline
- Website logo
- Favicon
- Website URL
- Contact email
- Footer text
- Copyright text
- Social links
- Default language
- Timezone

### Theme settings

- Light theme
- Dark theme
- System theme
- Primary color
- Secondary color
- Accent color
- Typography settings
- Layout preferences
- Header configuration
- Footer configuration

Use CSS variables and Tailwind-compatible theme tokens.

Provide a frontend theme switcher and persist user preference appropriately.

### Navigation settings

- Header menus
- Footer menus
- Custom menu items
- Nested navigation
- External links
- Visibility controls
- Menu ordering

---

## 14. Email and SMTP Management

Build a reusable email service.

### Email functionality

- Welcome email
- OTP email
- Email verification
- Password reset
- Password changed notification
- New user notification
- New comment notification
- Post published notification
- Scheduled publishing notification
- Admin security alerts

### SMTP configuration

Admin-configurable settings should include:

- SMTP host
- SMTP port
- SMTP username
- SMTP password
- Encryption/TLS settings
- Sender name
- Sender email
- Reply-to address

Security requirements:

- Encrypt sensitive credentials at rest.
- Never return SMTP passwords to frontend requests.
- Keep secrets in environment variables or a secure secret manager.
- Provide an authorized test-email feature.
- Log delivery status without logging sensitive message content.

Use a queue/background job system for reliable asynchronous delivery when needed.

---

## 15. Notification System

Build an extensible notification system.

### Notification types

- In-app notifications
- Email notifications
- Admin alerts
- Security notifications
- Content workflow notifications
- User activity notifications

### Features

- Read/unread status
- Mark as read
- Mark all as read
- Delete notifications
- Notification preferences
- Notification history
- Notification dropdown
- Unread count

Keep notification delivery modular so additional channels can be integrated later.

---

## 16. External Integrations

Create a centralized integrations module.

Each integration must have its own configuration, credentials, connection status, validation, permissions, and logs.

### A. Google Search Console

Support:

- Website property configuration.
- HTML meta-tag verification.
- DNS verification guidance.
- Search Console API integration where authorized.
- Sitemap submission workflow.
- Verification status.
- Connection status.
- Error reporting.

Never claim that a website is verified or a sitemap has been submitted unless the external service confirms success.

### B. Google Analytics

Support optional Google Analytics 4 integration:

- Measurement ID.
- Tracking configuration.
- Consent-aware tracking.
- Analytics script management.

### C. Meta integrations

Support configurable Meta integrations:

- Meta Pixel ID.
- Meta Pixel event configuration.
- Meta domain verification.
- Meta Open Graph sharing metadata.
- Meta App ID.
- Optional authorized Meta API integration.

Separate Meta Pixel tracking from Meta Graph API functionality. Do not assume that a Pixel ID grants Graph API access.

### D. Integration dashboard

Display:

- Integration name
- Connection status
- Configuration status
- Last successful sync
- Last error
- Test connection action
- Disconnect action

Never expose access tokens or application secrets in client-side code.

---

## 17. Application Security

Implement security throughout the entire application.

### Required security controls

- Secure authentication.
- Granular RBAC.
- Server-side authorization.
- CSRF protection where applicable.
- XSS prevention.
- Injection prevention in API/query construction and spreadsheet formula injection prevention.
- Input validation.
- Output encoding.
- Secure HTTP headers.
- Content Security Policy.
- Rate limiting.
- Brute-force protection.
- Secure session cookies.
- File upload validation.
- MIME type verification.
- File size limits.
- SVG sanitization.
- Private media protection.
- Secret management.
- Audit logging.
- Dependency vulnerability checks.
- Secure error handling.
- API request validation.
- CORS restrictions where applicable.
- Protection against IDOR.
- Secure password reset flows.
- Sensitive field protection.

Never trust client-side permissions.

Do not expose Google OAuth credentials, API keys, OTP secrets, SMTP passwords, or cloud credentials to the browser.

Create a security checklist and automated tests for critical security boundaries.

---

## 18. Performance and Scalability

Optimize the application for production.

Implement:

- React Server Components.
- Appropriate SSR and static rendering.
- ISR/revalidation where appropriate.
- Google API request optimization, bounded caching, and lookup strategies.
- Query optimization.
- Pagination.
- Image optimization.
- Lazy loading.
- Responsive image sizes.
- Caching.
- CDN-compatible media delivery.
- TanStack Query caching for interactive client-side views.
- Background jobs for expensive operations.
- Avoid unnecessary client-side JavaScript.
- Avoid unnecessary Google API requests.
- Error boundaries.
- Loading skeletons.

Use caching strategies that do not expose private or unpublished content.

---

## 19. Google Workspace Data Model and Content Architecture

Design a documented, typed Google Sheets workbook schema. Google Sheets is a lightweight structured store, not a relational database: model relationships with stable IDs and reference columns, validate them in the service layer, and do not claim database-enforced foreign keys or transactions.


### Mandatory Google Workspace storage responsibilities

Use these services as the only persistent content/data layer:

| Google service | Responsibility | Canonical data |
|---|---|---|
| Google Sheets | Structured application records and lookup metadata | Post/page metadata, taxonomy, user profiles/roles, comments, notifications, redirects, settings, audit events, integration metadata |
| Google Docs | Long-form editorial content | Full post body, page body, reusable long-form documents |
| Google Drive | Binary files and folder organization | Featured images, inline images, PDFs, videos, downloadable assets, exported backups |

Do not store the full article body in a large Sheets cell. Each Post/Page row must contain a stable `contentDocId` pointing to its Google Doc. Store only metadata and references in Sheets. A Doc must have one owning post/page record unless an explicitly documented reusable-document workflow is implemented.

### Required Google Sheets workbook tabs

Create and document at least these tabs with stable headers:

- `Posts`: id, title, slug, excerpt, contentDocId, featuredMediaId, categoryIds, tagIds, authorId, status, visibility, publishedAt, scheduledAt, updatedAt, readingTime, allowComments, isFeatured, canonicalUrl, seoTitle, seoDescription, ogMediaId, robotsIndex, robotsFollow, version.
- `Pages`: id, title, slug, contentDocId, featuredMediaId, parentPageId, template, menuOrder, status, authorId, publishedAt, updatedAt, SEO fields, version.
- `Categories`: id, name, slug, description, parentCategoryId, mediaId, SEO fields, status, version.
- `Tags`: id, name, slug, description, SEO fields, status, version.
- `Media`: id, driveFileId, fileName, originalName, mimeType, sizeBytes, width, height, altText, caption, description, uploadedBy, createdAt, visibility, storageFolderId, checksum.
- `Users`: id, email, displayName, avatarDriveFileId, roleIds, status, authProvider, createdAt, updatedAt. Never store passwords, OAuth secrets, refresh tokens, or session tokens here.
- `Roles`: id, name, permissionsJson, description, isSystemRole, updatedAt.
- `Comments`: id, postId, parentCommentId, authorUserId, guestName, guestEmail, body, status, createdAt, updatedAt.
- `Notifications`: id, recipientUserId, type, title, message, targetUrl, isRead, createdAt.
- `Redirects`: id, sourcePath, destinationUrl, statusCode, isActive, updatedAt.
- `SiteSettings`: key, valueJson, updatedAt, updatedBy.
- `SEOSettings`: key, valueJson, updatedAt, updatedBy.
- `EmailSettings`: non-secret configuration only; SMTP passwords and tokens must remain in a secret manager/environment variables.
- `IntegrationSettings`: non-secret configuration and status only; OAuth tokens/secrets must remain server-side secrets.
- `AuditLogs`: id, actorUserId, action, entityType, entityId, summary, createdAt, requestId.
- `IntegrationLogs`: id, integrationName, action, status, message, createdAt.

Use UUIDs or another collision-resistant stable ID for every record. Do not use row numbers as record IDs because sorting, insertion, and deletion can change row positions. Store relationships as IDs, not display names. Use JSON-encoded arrays only for compact, bounded lists such as category/tag ID references; validate every referenced ID in application code. For high-cardinality relationship sets, use dedicated join tabs such as `PostCategories` and `PostTags`.

### Google Docs content contract

- Create one Google Doc for each post/page when the record is created.
- Save the document ID in the matching Sheets row.
- Treat the linked Doc as the canonical long-form body.
- Use a controlled content format and document conversion layer for editor blocks, headings, links, lists, quotes, images, and embeds.
- Define how the custom rich-text editor serializes to Google Docs API requests and how it reconstructs editor state from Docs content.
- Do not assume Google Docs API preserves every custom editor feature; unsupported blocks must be represented safely or rejected with a clear validation message.
- On delete/archive, define whether the Doc is trashed, retained, or moved to an archive folder. Never permanently delete content without an explicit policy.
- Store SEO metadata and publishing workflow fields in Sheets, not in the body Doc.

### Google Drive folder contract

Provision a root folder using configuration, then create managed subfolders such as `Media/Images`, `Media/PDFs`, `Media/Videos`, `Media/Other`, `Content/Posts`, `Content/Pages`, `Backups`, and `Exports`. Store folder IDs in server configuration or a protected settings record. Never rely on folder names alone for lookup.

### Relationship model without a relational database

- Users → Posts: one-to-many through `Posts.authorId`.
- Posts ↔ Categories: many-to-many through `categoryIds` or a `PostCategories` tab.
- Posts ↔ Tags: many-to-many through `tagIds` or a `PostTags` tab.
- Posts → Comments: one-to-many through `Comments.postId`.
- Comments → Comments: self-reference through `parentCommentId`.
- Pages → Pages: self-reference through `parentPageId`.
- Categories → Categories: self-reference through `parentCategoryId`.
- Posts/Pages → Docs: one-to-one via `contentDocId`.
- Posts/Pages → Media: references via `featuredMediaId` and media ID lists.
- Users → Notifications: one-to-many through `Notifications.recipientUserId`.
- Media → Drive files: one-to-one via `driveFileId`.

Validate references before writes and provide a scheduled integrity checker that reports missing IDs, duplicate slugs, orphan Docs, and orphan Drive files. Because Sheets does not provide relational foreign keys or cross-service transactions, implement compensating actions and repair tools for partially completed workflows.

### Google API reliability and security requirements

- Use Google APIs only from server-side code. Never call privileged APIs directly from browser components.
- Use OAuth 2.0 with the least-privilege scopes required. Prefer a dedicated Google account or a Shared Drive for application-owned content. Confirm ownership/sharing behavior during setup; do not assume a service account can own files in a user's My Drive.
- Keep client secrets, refresh tokens, and service credentials in environment variables or a managed secret store.
- Use a dedicated Google Cloud project, enable only required APIs (Drive API, Sheets API, Docs API), configure OAuth consent, and restrict authorized redirect URIs.
- Support token refresh, revocation, reconnect flows, and clear connection diagnostics.
- Batch reads/writes where possible; avoid one API call per table row.
- Implement bounded caching for public content, with explicit invalidation after writes. Never cache private admin data across users.
- Handle `429`, `403 rate limit`, transient `5xx`, and network errors with truncated exponential backoff and jitter. Do not retry permanent permission/validation errors indefinitely.
- Respect current Google API quotas and payload limits; make retry settings configurable and log quota failures.
- Use idempotency keys or operation IDs for multi-step create/update workflows.
- Use a single-writer queue or per-record optimistic concurrency (`version` column) for conflicting writes. Re-read and compare version before updating; do not assume Sheets offers database transactions or safe concurrent row updates.
- Sanitize all values rendered in the admin UI. Prevent spreadsheet formula injection by escaping untrusted strings beginning with `=`, `+`, `-`, or `@` when writing user-provided text into Sheets.
- Use least-privilege Drive sharing. Validate actual file permissions before returning public URLs.
- Implement backup/export of Sheets and Docs metadata/content plus Drive file manifests. Document restore procedures and test them.
- Make Google API quota usage, failed syncs, stale cache, and connection health visible to administrators.

### Important limitations and architectural guardrails

Google Sheets is not a relational database. It has no database-enforced foreign keys, joins, row-level transactional guarantees, or database-grade query engine. Google APIs impose request quotas and rate limits. Large datasets, frequent concurrent writes, complex search, analytics queries, and high-traffic workloads may outgrow this architecture.

Therefore:
- Keep this design appropriate for a small-to-medium, low-write-volume blog.
- Use server-side caching, pagination, batching, stable IDs, schema validation, and integrity checks.
- Do not promise database-level consistency or unlimited scale.
- Define measurable thresholds that trigger migration to a proper database if traffic, record volume, write concurrency, or query complexity grows.
- Do not silently introduce a database, even as a cache. Ask the user before changing the no-database requirement.

### Required data-layer deliverables

Before building the admin modules, provide:
- A Google Workspace architecture diagram.
- A workbook tab/column specification.
- Relationship matrix and ID strategy.
- Google Docs content serialization contract.
- Drive folder and permission plan.
- OAuth setup guide and exact required API scopes.
- `.env.example` with placeholders only.
- Idempotent setup/provisioning script.
- Versioned Sheets schema and migration scripts.
- Retry, cache invalidation, concurrency, and backup strategy.
- Integration tests using a dedicated test spreadsheet, test Docs, and test Drive folder.


Required Google Sheets tabs:

- Users
- Posts
- Pages
- Categories
- Tags
- Media
- Comments
- Notifications
- Redirects
- AuditLogs
- Roles (if required)
- IntegrationLogs
- PostCategories / PostTags (when separate join tabs are needed)

Required settings tabs:

- Site Settings
- SEO Settings
- Theme Settings
- Email Settings
- Integration Settings
- Navigation Settings

### Google Sheets data-model requirements

- Proper relationships.
- Required and optional fields.
- Unique slug constraints.
- Appropriate lookup strategy, cached ID maps, and indexed-range reads where supported.
- Timestamps.
- Ownership relationships.
- Application-enforced referential integrity using stable IDs and validation.
- Safe deletion strategies.
- Versioned spreadsheet schema and idempotent migration scripts.
- Revision history using Google Docs version history and application-level content snapshots where required.
- Data validation.

Provision the required Google Sheets spreadsheet, tabs, header rows, named ranges where useful, and Drive folders through an idempotent setup script. Version the workbook schema in code, validate headers at startup/health checks, and provide safe migration scripts for adding or renaming columns. Do not create or use a traditional database.

---

## 20. Testing and Quality Assurance

Testing is mandatory.

Do not mark any feature complete merely because its UI exists.

### Unit testing

Test:

- Utility functions.
- Custom hooks.
- Validation schemas.
- SEO generation.
- Permission helpers.
- Media utilities.
- Authentication utilities.

### Integration testing

Test:

- Google Sheets read/write operations and Google Docs/Drive API operations.
- Sheet schema validation, repository operations, and relationship integrity checks.
- REST endpoints.
- Authentication.
- OTP workflows.
- Email service.
- Google Drive media uploads, permissions, downloads, and deletion.
- Upload validation.
- RBAC.
- SEO metadata generation.

### End-to-end testing

Use Playwright to test:

1. Public website navigation.
2. User login.
3. OTP verification.
4. Password reset.
5. Admin dashboard.
6. Post creation.
7. Post editing.
8. Post deletion.
9. Publishing and scheduling.
10. Page management.
11. Category management.
12. Tag management.
13. Media uploads.
14. Featured image selection.
15. Gallery selection.
16. Role and permission management.
17. Theme switching.
18. SMTP testing.
19. Notification management.
20. SEO configuration.
21. Google Search Console configuration.
22. Meta integration configuration.

### Security testing

Test:

- Unauthorized access.
- Privilege escalation.
- IDOR.
- Invalid authentication.
- OTP brute-force attempts.
- Rate limiting.
- Malicious uploads.
- XSS payloads.
- CSRF scenarios.
- Permission bypass.
- Secret leakage.

### Quality checks

Run:

- TypeScript type checking.
- ESLint.
- Production build.
- Unit tests.
- Integration tests.
- E2E tests.
- Accessibility checks.
- SEO output checks.
- Performance checks.

Provide test results and clearly identify failures.

---

## 21. Development Workflow

Follow a phased implementation strategy.

### Phase 1 — Foundation

- Project initialization.
- Next.js App Router.
- TypeScript.
- Tailwind CSS.
- shadcn/ui.
- Next.js custom CMS foundation and Google Workspace API setup.
- Google Sheets/Docs/Drive API authentication and connection tests.
- Environment configuration.
- Initial project architecture.

### Phase 2 — Google Workspace Data Layer

- Spreadsheet tabs, headers, and typed record schemas.
- Google Docs content templates and global settings stored in Sheets.
- ID-based relationships and application-level integrity validation.
- Versioned Sheets schema setup and migration scripts.
- Custom Next.js admin dashboard and Google Workspace connection status.

### Phase 3 — Authentication and Permissions

- Admin authentication.
- OTP login.
- Password reset.
- Email verification.
- Roles.
- Permissions.
- Security policies.

### Phase 4 — Content Management

- Posts.
- Pages.
- Categories.
- Tags.
- Revisions.
- Drafts.
- Publishing.
- Scheduling.

### Phase 5 — Media Management

- Media library.
- Uploads.
- Image processing.
- PDF handling.
- Video handling.
- Galleries.
- Google Drive folder provisioning and Drive API media storage.

### Phase 6 — Public Website

- Home page.
- Blog listing.
- Post detail.
- Categories.
- Tags.
- Static pages.
- Search.
- Responsive layouts.

### Phase 7 — SEO

- Metadata.
- Sitemap.
- Robots.
- Canonical URLs.
- JSON-LD.
- SEO dashboard.
- Redirects.

### Phase 8 — Communications

- SMTP.
- OTP emails.
- Password reset emails.
- Notifications.
- Background jobs.

### Phase 9 — Integrations

- Google Search Console.
- Google Analytics.
- Meta Pixel.
- Meta App configuration.
- Integration testing.

### Phase 10 — Production Readiness

- Security audit.
- Performance optimization.
- Automated tests.
- Error monitoring.
- Backup strategy.
- Deployment.
- Documentation.

---

## 22. Coding and Delivery Rules

Follow these rules during every implementation phase.

1. Start by understanding the complete requirements.
2. Present the proposed architecture before writing large amounts of code.
3. Create a clear folder structure.
4. Explain the purpose of important files.
5. Build reusable components.
6. Keep business logic out of UI components.
7. Use service and repository abstractions only where they add value.
8. Use custom hooks for reusable client-side logic.
9. Use Zod for validation.
10. Use TypeScript interfaces and types.
11. Use environment variables for secrets and configuration.
12. Provide complete working code, not isolated fragments.
13. Include error handling and loading states.
14. Include authorization checks.
15. Write tests for every critical module.
16. Update documentation when architecture changes.
17. Do not silently change previously agreed technologies.
17a. Google Workspace is the only persistent data layer: do not add Payload CMS, PostgreSQL, MongoDB, SQLite, MySQL, Redis, or another database without explicit user approval.
18. Do not invent completed functionality.
19. Never skip migrations or security checks.
20. Do not move to the next major phase until the current phase builds and its relevant tests pass.

For each phase, deliver:

- Objectives.
- Architecture.
- Folder structure.
- Required dependencies.
- Complete implementation.
- Environment variables.
- Google Sheets/Docs/Drive data changes and schema migration instructions.
- API details.
- Testing instructions.
- Test results.
- Known limitations.
- Next phase.

## 23. Final Goal

Deliver a complete, secure, scalable, SEO-friendly blogging platform with a WordPress-like CMS experience.

The administrator must be able to manage the entire website from one dashboard without needing to modify source code for normal content and configuration operations.

The platform should be designed for future extension into:

- Multiple authors.
- Multiple administrators.
- Multiple content types.
- Multiple websites or tenants if required later.
- Newsletter subscriptions.
- Advanced analytics.
- Monetization.
- Advertisement management.
- Custom integrations.
- Additional CMS functionality.

Build the application as a real production-oriented software product, not merely a frontend demonstration.
