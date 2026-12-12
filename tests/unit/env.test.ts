import { afterEach, describe, expect, it } from "vitest";
import {
  checkGoogleWorkspaceConfig,
  getAllowedAdminEmails,
  getServerEnv,
  resetServerEnvCache,
} from "@/config/env";

describe("Server environment configuration", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    resetServerEnvCache();
  });

  it("treats placeholder values as unconfigured in oauth mode", () => {
    process.env.GOOGLE_WORKSPACE_AUTH_MODE = "oauth";
    process.env.GOOGLE_OAUTH_CLIENT_ID = "your-google-oauth-client-id";
    process.env.GOOGLE_OAUTH_CLIENT_SECRET = "";
    process.env.GOOGLE_WORKSPACE_REFRESH_TOKEN = "";
    process.env.GOOGLE_SPREADSHEET_ID = "";
    process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID = "";

    const result = checkGoogleWorkspaceConfig(getServerEnv());
    expect(result.configured).toBe(false);
    expect(result.authMode).toBe("oauth");
    expect(result.missingKeys).toContain("GOOGLE_OAUTH_CLIENT_ID");
    expect(result.missingKeys).toContain("GOOGLE_SPREADSHEET_ID");
    expect(result.missingKeys).toContain("GOOGLE_DRIVE_ROOT_FOLDER_ID");
  });

  it("recognizes valid service_account configuration", () => {
    process.env.GOOGLE_WORKSPACE_AUTH_MODE = "service_account";
    process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL = "cms@example.iam.gserviceaccount.com";
    process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY = "-----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----";
    process.env.GOOGLE_SPREADSHEET_ID = "sheet-123";
    process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID = "folder-456";

    const result = checkGoogleWorkspaceConfig(getServerEnv());
    expect(result.configured).toBe(true);
    expect(result.missingKeys).toEqual([]);
  });

  it("parses and normalizes ADMIN_ALLOWED_EMAILS", () => {
    process.env.ADMIN_ALLOWED_EMAILS = " Admin@Example.com, editor@example.com , ";
    const emails = getAllowedAdminEmails(getServerEnv());
    expect(emails).toEqual(["admin@example.com", "editor@example.com"]);
  });
});
