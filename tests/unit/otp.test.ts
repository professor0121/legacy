import { afterEach, describe, expect, it } from "vitest";
import { OtpChallengeManager } from "@/lib/auth/otp";

describe("OTP challenge lifecycle and security", () => {
  const manager = new OtpChallengeManager();

  afterEach(() => {
    manager.clear();
  });

  it("verifies valid OTP once and rejects replay", () => {
    const baseNow = Date.now();
    const issued = manager.issueChallenge({
      email: "Admin@Example.com",
      purpose: "login",
      now: baseNow,
    });

    expect(issued.result.cooldownActive).toBe(false);
    expect(issued.devCodeForDelivery).toMatch(/^\d{6}$/);

    const first = manager.verifyChallenge({
      challengeToken: issued.result.challengeToken,
      email: "admin@example.com",
      code: issued.devCodeForDelivery!,
      now: baseNow + 5_000,
    });
    expect(first).toEqual({ valid: true, email: "admin@example.com", purpose: "login" });

    const replay = manager.verifyChallenge({
      challengeToken: issued.result.challengeToken,
      email: "admin@example.com",
      code: issued.devCodeForDelivery!,
      now: baseNow + 6_000,
    });
    expect(replay).toEqual({ valid: false, reason: "ALREADY_USED" });
  });

  it("enforces resend cooldown, invalidates prior challenges, and locks out after 5 wrong attempts", () => {
    const baseNow = Date.now();
    const first = manager.issueChallenge({
      email: "user@example.com",
      purpose: "login",
      now: baseNow,
    });

    const tooSoon = manager.issueChallenge({
      email: "user@example.com",
      purpose: "login",
      now: baseNow + 20_000,
    });
    expect(tooSoon.result.cooldownActive).toBe(true);
    expect(tooSoon.result.retryAfterSeconds).toBe(40);

    const second = manager.issueChallenge({
      email: "user@example.com",
      purpose: "login",
      now: baseNow + 65_000,
    });
    expect(second.result.cooldownActive).toBe(false);

    // First challenge should now be invalidated
    const oldVerify = manager.verifyChallenge({
      challengeToken: first.result.challengeToken,
      email: "user@example.com",
      code: first.devCodeForDelivery!,
      now: baseNow + 66_000,
    });
    expect(oldVerify.valid).toBe(false);

    for (let i = 0; i < 4; i++) {
      const bad = manager.verifyChallenge({
        challengeToken: second.result.challengeToken,
        email: "user@example.com",
        code: "000000",
        now: baseNow + 67_000 + i,
      });
      expect(bad).toEqual({
        valid: false,
        reason: "INVALID_CODE",
        remainingAttempts: 4 - i,
      });
    }

    const fifth = manager.verifyChallenge({
      challengeToken: second.result.challengeToken,
      email: "user@example.com",
      code: "000000",
      now: baseNow + 68_000,
    });
    expect(fifth).toEqual({
      valid: false,
      reason: "MAX_ATTEMPTS_EXCEEDED",
      remainingAttempts: 0,
    });
  });

  it("rejects expired OTP challenges", () => {
    const baseNow = Date.now();
    const issued = manager.issueChallenge({
      email: "expired@example.com",
      purpose: "login",
      now: baseNow,
    });

    const outcome = manager.verifyChallenge({
      challengeToken: issued.result.challengeToken,
      email: "expired@example.com",
      code: issued.devCodeForDelivery!,
      now: baseNow + 11 * 60 * 1000,
    });
    expect(outcome).toEqual({ valid: false, reason: "EXPIRED_OR_INVALID" });
  });
});
