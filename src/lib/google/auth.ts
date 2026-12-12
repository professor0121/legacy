import "server-only";
import { google } from "googleapis";
import type { JWT, OAuth2Client } from "google-auth-library";
import { checkGoogleWorkspaceConfig, getServerEnv } from "@/config/env";
import { GOOGLE_WORKSPACE_SCOPES } from "@/lib/google/workspace.config";
import type { GoogleServiceProbeResult } from "@/types/google-workspace";

export type GoogleWorkspaceAuthClient = OAuth2Client | JWT;

let cachedAuthClient: GoogleWorkspaceAuthClient | null = null;
let cachedAuthFingerprint: string | null = null;

function buildAuthFingerprint(): string {
  const env = getServerEnv();
  return [
    env.GOOGLE_WORKSPACE_AUTH_MODE,
    env.GOOGLE_OAUTH_CLIENT_ID ?? "",
    env.GOOGLE_WORKSPACE_REFRESH_TOKEN ? "has_rt" : "no_rt",
    env.GOOGLE_SERVICE_ACCOUNT_EMAIL ?? "",
    env.GOOGLE_WORKSPACE_IMPERSONATE_EMAIL ?? "",
  ].join("|");
}

/**
 * Builds or returns the cached server-side Google Workspace auth client.
 * Supports both dedicated-account OAuth 2.0 (refresh token) and Service Account JWT.
 */
export function getGoogleAuthClient(): GoogleWorkspaceAuthClient {
  const env = getServerEnv();
  const fingerprint = buildAuthFingerprint();

  if (cachedAuthClient && cachedAuthFingerprint === fingerprint) {
    return cachedAuthClient;
  }

  if (env.GOOGLE_WORKSPACE_AUTH_MODE === "oauth") {
    if (
      !env.GOOGLE_OAUTH_CLIENT_ID ||
      !env.GOOGLE_OAUTH_CLIENT_SECRET ||
      !env.GOOGLE_WORKSPACE_REFRESH_TOKEN
    ) {
      throw new Error(
        "Google Workspace OAuth credentials are missing. Configure GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET, and GOOGLE_WORKSPACE_REFRESH_TOKEN."
      );
    }

    const oauth2Client = new google.auth.OAuth2(
      env.GOOGLE_OAUTH_CLIENT_ID,
      env.GOOGLE_OAUTH_CLIENT_SECRET,
      env.GOOGLE_OAUTH_REDIRECT_URI
    );

    oauth2Client.setCredentials({
      refresh_token: env.GOOGLE_WORKSPACE_REFRESH_TOKEN,
    });

    cachedAuthClient = oauth2Client;
    cachedAuthFingerprint = fingerprint;
    return oauth2Client;
  }

  if (!env.GOOGLE_SERVICE_ACCOUNT_EMAIL || !env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY) {
    throw new Error(
      "Google Service Account credentials are missing. Configure GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY."
    );
  }

  const normalizedKey = env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY.replace(/\\n/g, "\n");
  const jwtClient = new google.auth.JWT({
    email: env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    key: normalizedKey,
    scopes: [...GOOGLE_WORKSPACE_SCOPES],
    subject: env.GOOGLE_WORKSPACE_IMPERSONATE_EMAIL || undefined,
  });

  cachedAuthClient = jwtClient;
  cachedAuthFingerprint = fingerprint;
  return jwtClient;
}

export function resetGoogleAuthClient(): void {
  cachedAuthClient = null;
  cachedAuthFingerprint = null;
}

/**
 * Verifies that server-side Google credentials can mint a valid access token
 * without returning or logging the token value.
 */
export async function probeGoogleAuth(): Promise<GoogleServiceProbeResult> {
  const start = Date.now();
  const config = checkGoogleWorkspaceConfig();

  const authMissing = config.missingKeys.filter(
    (k) => k !== "GOOGLE_SPREADSHEET_ID" && k !== "GOOGLE_DRIVE_ROOT_FOLDER_ID"
  );

  if (authMissing.length > 0) {
    return {
      service: "auth",
      status: "unconfigured",
      latencyMs: Date.now() - start,
      message: `Google ${config.authMode} credentials not configured.`,
      details: {
        authMode: config.authMode,
        missingKeys: authMissing,
      },
    };
  }

  try {
    const auth = getGoogleAuthClient();
    const tokenResponse = await auth.getAccessToken();
    const hasToken = Boolean(tokenResponse?.token);

    if (!hasToken) {
      return {
        service: "auth",
        status: "error",
        latencyMs: Date.now() - start,
        message: "Google auth client did not return an access token.",
      };
    }

    return {
      service: "auth",
      status: "healthy",
      latencyMs: Date.now() - start,
      message: `Authenticated successfully via ${config.authMode}.`,
      details: {
        authMode: config.authMode,
      },
    };
  } catch (error) {
    return {
      service: "auth",
      status: "error",
      latencyMs: Date.now() - start,
      message: error instanceof Error ? error.message : "Authentication check failed.",
    };
  }
}
