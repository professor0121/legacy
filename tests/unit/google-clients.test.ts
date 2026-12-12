import { afterEach, describe, expect, it } from "vitest";
import { resetServerEnvCache } from "@/config/env";
import { resetGoogleAuthClient } from "@/lib/google/auth";
import { checkGoogleWorkspaceHealth } from "@/services/google-workspace.service";

describe("Google Workspace health diagnostics", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    resetServerEnvCache();
    resetGoogleAuthClient();
  });

  it("reports unconfigured status cleanly without throwing when credentials are missing", async () => {
    process.env.GOOGLE_WORKSPACE_AUTH_MODE = "oauth";
    process.env.GOOGLE_OAUTH_CLIENT_ID = "";
    process.env.GOOGLE_OAUTH_CLIENT_SECRET = "";
    process.env.GOOGLE_WORKSPACE_REFRESH_TOKEN = "";
    process.env.GOOGLE_SPREADSHEET_ID = "";
    process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID = "";

    const report = await checkGoogleWorkspaceHealth();
    expect(report.configured).toBe(false);
    expect(report.overallStatus).toBe("unconfigured");
    expect(report.services.auth.status).toBe("unconfigured");
    expect(report.services.sheets.status).toBe("unconfigured");
    expect(report.services.docs.status).toBe("unconfigured");
    expect(report.services.drive.status).toBe("unconfigured");
  });
});
