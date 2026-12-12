import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { google } from "googleapis";
import { cookies } from "next/headers";
import { getServerEnv } from "@/config/env";
import { signPayload, verifySignedPayload } from "@/lib/auth/session";
import { GOOGLE_OAUTH_LOGIN_SCOPES } from "@/lib/google/workspace.config";

const OAUTH_STATE_COOKIE = "wp_oauth_state";

interface OAuthStateCookiePayload {
  state: string;
  codeVerifier: string;
  redirectTo: string;
  exp: number;
}

export function getStaffOAuthRedirectUri(): string {
  const env = getServerEnv();
  if (env.GOOGLE_OAUTH_REDIRECT_URI) {
    return env.GOOGLE_OAUTH_REDIRECT_URI;
  }
  return `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/api/auth/google/callback`;
}

export function isGoogleStaffOAuthConfigured(): boolean {
  const env = getServerEnv();
  return Boolean(
    env.GOOGLE_OAUTH_CLIENT_ID &&
      !env.GOOGLE_OAUTH_CLIENT_ID.startsWith("your-") &&
      env.GOOGLE_OAUTH_CLIENT_SECRET &&
      !env.GOOGLE_OAUTH_CLIENT_SECRET.startsWith("your-")
  );
}

function createStaffOAuthClient() {
  const env = getServerEnv();
  if (!isGoogleStaffOAuthConfigured()) {
    throw new Error("Google OAuth client credentials are not configured.");
  }
  return new google.auth.OAuth2(
    env.GOOGLE_OAUTH_CLIENT_ID,
    env.GOOGLE_OAUTH_CLIENT_SECRET,
    getStaffOAuthRedirectUri()
  );
}

export function sanitizeRedirectPath(raw: string | null | undefined): string {
  if (!raw) return "/admin";
  if (!raw.startsWith("/") || raw.startsWith("//")) return "/admin";
  return raw;
}

export async function createGoogleLoginUrl(redirectTo?: string): Promise<string> {
  const client = createStaffOAuthClient();
  const state = randomBytes(24).toString("base64url");
  const codeVerifier = randomBytes(32).toString("base64url");
  const codeChallenge = createHash("sha256").update(codeVerifier).digest("base64url");

  const payload: OAuthStateCookiePayload = {
    state,
    codeVerifier,
    redirectTo: sanitizeRedirectPath(redirectTo),
    exp: Math.floor(Date.now() / 1000) + 600,
  };

  const env = getServerEnv();
  const store = await cookies();
  store.set(OAUTH_STATE_COOKIE, signPayload(payload), {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });

  return client.generateAuthUrl({
    access_type: "online",
    scope: [...GOOGLE_OAUTH_LOGIN_SCOPES],
    state,
    code_challenge: codeChallenge,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    code_challenge_method: "S256" as any,
    prompt: "select_account",
  });
}

export interface VerifiedGoogleProfile {
  email: string;
  displayName: string;
  pictureUrl?: string;
  redirectTo: string;
}

export async function exchangeGoogleOAuthCallback(
  code: string,
  returnedState: string
): Promise<VerifiedGoogleProfile> {
  const store = await cookies();
  const rawCookie = store.get(OAUTH_STATE_COOKIE)?.value;
  store.delete(OAUTH_STATE_COOKIE);

  if (!rawCookie) {
    throw new Error("Missing OAuth state cookie. Please retry signing in.");
  }

  const parsed = verifySignedPayload<OAuthStateCookiePayload>(rawCookie);
  if (!parsed || parsed.state !== returnedState) {
    throw new Error("Invalid or expired OAuth state.");
  }

  const client = createStaffOAuthClient();
  const { tokens } = await client.getToken({
    code,
    codeVerifier: parsed.codeVerifier,
  });

  client.setCredentials(tokens);

  const oauth2 = google.oauth2({ version: "v2", auth: client });
  const userInfo = await oauth2.userinfo.get();
  const email = userInfo.data.email?.trim().toLowerCase();
  const verifiedEmail = userInfo.data.verified_email;

  if (!email || !verifiedEmail) {
    throw new Error("Google account email is missing or unverified.");
  }

  return {
    email,
    displayName: userInfo.data.name?.trim() || email.split("@")[0] || "Staff User",
    pictureUrl: userInfo.data.picture ?? undefined,
    redirectTo: parsed.redirectTo,
  };
}
