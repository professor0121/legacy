export const WORKBOOK_SCHEMA_VERSION = "1.0.0";

export const GOOGLE_WORKSPACE_SCOPES = [
  "https://www.googleapis.com/auth/spreadsheets",
  "https://www.googleapis.com/auth/documents",
  "https://www.googleapis.com/auth/drive",
] as const;

export const GOOGLE_OAUTH_LOGIN_SCOPES = [
  "openid",
  "https://www.googleapis.com/auth/userinfo.email",
  "https://www.googleapis.com/auth/userinfo.profile",
] as const;

export const MANAGED_DRIVE_FOLDERS = {
  MEDIA_ROOT: "Media",
  MEDIA_IMAGES: "Media/Images",
  MEDIA_PDFS: "Media/PDFs",
  MEDIA_VIDEOS: "Media/Videos",
  MEDIA_OTHER: "Media/Other",
  CONTENT_ROOT: "Content",
  CONTENT_POSTS: "Content/Posts",
  CONTENT_PAGES: "Content/Pages",
  BACKUPS: "Backups",
  EXPORTS: "Exports",
} as const;

export const REQUIRED_SHEET_TABS = [
  "Posts",
  "Pages",
  "Categories",
  "Tags",
  "PostCategories",
  "PostTags",
  "Media",
  "Users",
  "Roles",
  "Comments",
  "Notifications",
  "Redirects",
  "SiteSettings",
  "SEOSettings",
  "ThemeSettings",
  "EmailSettings",
  "IntegrationSettings",
  "NavigationSettings",
  "AuditLogs",
  "IntegrationLogs",
  "SchemaMigrations",
] as const;

export type RequiredSheetTab = (typeof REQUIRED_SHEET_TABS)[number];
