import "server-only";
import { z } from "zod";

const googleAuthModeSchema = z.enum(["oauth", "service_account"]);

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_SITE_NAME: z.string().min(1).default("WorkspacePress"),

  SESSION_SECRET: z.string().optional(),
  ADMIN_ALLOWED_EMAILS: z.string().default(""),

  GOOGLE_WORKSPACE_AUTH_MODE: googleAuthModeSchema.default("oauth"),

  // OAuth 2.0 mode
  GOOGLE_OAUTH_CLIENT_ID: z.string().optional(),
  GOOGLE_OAUTH_CLIENT_SECRET: z.string().optional(),
  GOOGLE_OAUTH_REDIRECT_URI: z.string().optional(),
  GOOGLE_WORKSPACE_REFRESH_TOKEN: z.string().optional(),

  // Service Account mode
  GOOGLE_SERVICE_ACCOUNT_EMAIL: z.string().optional(),
  GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY: z.string().optional(),
  GOOGLE_WORKSPACE_IMPERSONATE_EMAIL: z.string().optional(),

  // Target Workspace IDs
  GOOGLE_SPREADSHEET_ID: z.string().optional(),
  GOOGLE_DRIVE_ROOT_FOLDER_ID: z.string().optional(),

  // Optional Managed Subfolder Overrides
  GOOGLE_DRIVE_IMAGES_FOLDER_ID: z.string().optional(),
  GOOGLE_DRIVE_PDFS_FOLDER_ID: z.string().optional(),
  GOOGLE_DRIVE_VIDEOS_FOLDER_ID: z.string().optional(),
  GOOGLE_DRIVE_OTHER_FOLDER_ID: z.string().optional(),
  GOOGLE_DRIVE_POSTS_DOCS_FOLDER_ID: z.string().optional(),
  GOOGLE_DRIVE_PAGES_DOCS_FOLDER_ID: z.string().optional(),
  GOOGLE_DRIVE_BACKUPS_FOLDER_ID: z.string().optional(),
  GOOGLE_DRIVE_EXPORTS_FOLDER_ID: z.string().optional(),

  // Retry & Cache Tuning
  GOOGLE_API_MAX_RETRIES: z.coerce.number().int().min(0).max(10).default(4),
  GOOGLE_API_RETRY_BASE_MS: z.coerce.number().int().min(50).max(10000).default(500),
  GOOGLE_API_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(15000),
  PUBLIC_CACHE_TTL_SECONDS: z.coerce.number().int().min(0).max(86400).default(60),

  // Email / SMTP (Phase 8)
  ENCRYPTION_SECRET: z.string().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).optional(),
  SMTP_SECURE: z.string().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM_NAME: z.string().optional(),
  SMTP_FROM_EMAIL: z.string().optional(),
  SMTP_REPLY_TO: z.string().optional(),

  // External Integrations (Phase 9)
  GOOGLE_SEARCH_CONSOLE_SITE_URL: z.string().optional(),
  NEXT_PUBLIC_GA_MEASUREMENT_ID: z.string().optional(),
  NEXT_PUBLIC_META_PIXEL_ID: z.string().optional(),
  META_GRAPH_ACCESS_TOKEN: z.string().optional(),
});

export type ServerEnv = z.infer<typeof envSchema>;

let cachedEnv: ServerEnv | null = null;

/**
 * Parses and caches validated server-side environment variables.
 * Never import this module in Client Components.
 */
export function getServerEnv(): ServerEnv {
  if (cachedEnv && process.env.NODE_ENV !== "test") {
    return cachedEnv;
  }

  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}

export function resetServerEnvCache(): void {
  cachedEnv = null;
}

export interface WorkspaceConfigCheck {
  configured: boolean;
  authMode: "oauth" | "service_account";
  missingKeys: string[];
}

const PLACEHOLDER_PREFIXES = ["your-", "replace-with-"];

function isConfiguredValue(value: string | undefined): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return !PLACEHOLDER_PREFIXES.some((prefix) => trimmed.startsWith(prefix));
}

/**
 * Inspects whether required Google Workspace credentials and resource IDs are present
 * without throwing during Next.js build or initial setup inspection.
 */
export function checkGoogleWorkspaceConfig(env: ServerEnv = getServerEnv()): WorkspaceConfigCheck {
  const missingKeys: string[] = [];

  if (env.GOOGLE_WORKSPACE_AUTH_MODE === "oauth") {
    if (!isConfiguredValue(env.GOOGLE_OAUTH_CLIENT_ID)) {
      missingKeys.push("GOOGLE_OAUTH_CLIENT_ID");
    }
    if (!isConfiguredValue(env.GOOGLE_OAUTH_CLIENT_SECRET)) {
      missingKeys.push("GOOGLE_OAUTH_CLIENT_SECRET");
    }
    if (!isConfiguredValue(env.GOOGLE_WORKSPACE_REFRESH_TOKEN)) {
      missingKeys.push("GOOGLE_WORKSPACE_REFRESH_TOKEN");
    }
  } else {
    if (!isConfiguredValue(env.GOOGLE_SERVICE_ACCOUNT_EMAIL)) {
      missingKeys.push("GOOGLE_SERVICE_ACCOUNT_EMAIL");
    }
    if (!isConfiguredValue(env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY)) {
      missingKeys.push("GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY");
    }
  }

  if (!isConfiguredValue(env.GOOGLE_SPREADSHEET_ID)) {
    missingKeys.push("GOOGLE_SPREADSHEET_ID");
  }
  if (!isConfiguredValue(env.GOOGLE_DRIVE_ROOT_FOLDER_ID)) {
    missingKeys.push("GOOGLE_DRIVE_ROOT_FOLDER_ID");
  }

  return {
    configured: missingKeys.length === 0,
    authMode: env.GOOGLE_WORKSPACE_AUTH_MODE,
    missingKeys,
  };
}

export function getAllowedAdminEmails(env: ServerEnv = getServerEnv()): string[] {
  return env.ADMIN_ALLOWED_EMAILS.split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}
