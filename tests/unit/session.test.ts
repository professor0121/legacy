import { afterEach, describe, expect, it } from "vitest";
import { resetServerEnvCache } from "@/config/env";
import { createSessionToken, verifySessionToken } from "@/lib/auth/session";

describe("Signed session tokens", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    resetServerEnvCache();
  });

  it("signs and verifies valid session payloads and rejects tampered tokens", () => {
    process.env.SESSION_SECRET = "a".repeat(64);
    resetServerEnvCache();

    const token = createSessionToken({
      userId: "550e8400-e29b-41d4-a716-446655440001",
      email: "admin@example.com",
      sessionVersion: 2,
      authProvider: "google",
      ttlSeconds: 300,
    });

    const verified = verifySessionToken(token);
    expect(verified?.sub).toBe("550e8400-e29b-41d4-a716-446655440001");
    expect(verified?.sessionVersion).toBe(2);

    const tampered = `${token.slice(0, -4)}XXXX`;
    expect(verifySessionToken(tampered)).toBeNull();
  });

  it("rejects expired session tokens", () => {
    process.env.SESSION_SECRET = "b".repeat(64);
    resetServerEnvCache();

    const expired = createSessionToken({
      userId: "550e8400-e29b-41d4-a716-446655440001",
      email: "admin@example.com",
      sessionVersion: 1,
      authProvider: "otp",
      ttlSeconds: -10,
    });

    expect(verifySessionToken(expired)).toBeNull();
  });
});
