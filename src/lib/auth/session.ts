import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getServerEnv } from "@/config/env";
import type { SessionTokenPayload } from "@/types/auth";

export const SESSION_COOKIE_NAME = "wp_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

let ephemeralDevSecret: string | null = null;

export function getSigningSecret(): string {
  const env = getServerEnv();
  const configured = env.SESSION_SECRET?.trim();

  if (
    configured &&
    configured.length >= 32 &&
    !configured.startsWith("replace-with-")
  ) {
    return configured;
  }

  if (env.NODE_ENV === "production") {
    throw new Error(
      "SESSION_SECRET must be set to at least 32 characters in production."
    );
  }

  if (!ephemeralDevSecret) {
    ephemeralDevSecret = randomBytes(32).toString("hex");
  }
  return ephemeralDevSecret;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input).toString("base64url");
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, "base64url").toString("utf8");
}

export function signPayload<T extends object>(payload: T): string {
  const secret = getSigningSecret();
  const body = base64UrlEncode(JSON.stringify(payload));
  const signature = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${signature}`;
}

export function verifySignedPayload<T extends { exp?: number }>(token: string): T | null {
  if (!token || !token.includes(".")) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [body, sig] = parts;
  if (!body || !sig) return null;

  const secret = getSigningSecret();
  const expectedSig = createHmac("sha256", secret).update(body).digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(body)) as T;
    if (typeof parsed.exp === "number" && Math.floor(Date.now() / 1000) > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function createSessionToken(input: {
  userId: string;
  email: string;
  sessionVersion: number;
  authProvider: "google" | "otp" | "external_idp";
  ttlSeconds?: number;
}): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionTokenPayload = {
    sub: input.userId,
    email: input.email,
    sessionVersion: input.sessionVersion,
    authProvider: input.authProvider,
    iat: now,
    exp: now + (input.ttlSeconds ?? SESSION_TTL_SECONDS),
  };
  return signPayload(payload);
}

export function verifySessionToken(token: string): SessionTokenPayload | null {
  return verifySignedPayload<SessionTokenPayload>(token);
}

export function buildSessionCookieOptions(maxAgeSeconds = SESSION_TTL_SECONDS) {
  const env = getServerEnv();
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export async function setSessionCookie(token: string): Promise<void> {
  const store = await cookies();
  const opts = buildSessionCookieOptions();
  store.set(opts.name, token, opts);
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  const opts = buildSessionCookieOptions(0);
  store.set(opts.name, "", opts);
}

export async function readSessionFromCookies(): Promise<SessionTokenPayload | null> {
  const store = await cookies();
  const raw = store.get(SESSION_COOKIE_NAME)?.value;
  if (!raw) return null;
  return verifySessionToken(raw);
}
