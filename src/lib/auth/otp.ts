import "server-only";
import { createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { getSigningSecret, signPayload, verifySignedPayload } from "@/lib/auth/session";

const OTP_TTL_SECONDS = 10 * 60; // 10 minutes
const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const OTP_MAX_ATTEMPTS = 5;

interface OtpChallengeRecord {
  challengeId: string;
  email: string;
  purpose: "login" | "email_verification" | "account_recovery";
  salt: string;
  otpHash: string;
  attempts: number;
  consumed: boolean;
  createdAtMs: number;
  expiresAtMs: number;
}

interface SignedOtpCookiePayload {
  challengeId: string;
  email: string;
  purpose: "login" | "email_verification" | "account_recovery";
  exp: number;
}

export interface OtpIssueResult {
  challengeToken: string;
  expiresInSeconds: number;
  cooldownActive: boolean;
  retryAfterSeconds: number;
}

export type OtpVerifyOutcome =
  | { valid: true; email: string; purpose: "login" | "email_verification" | "account_recovery" }
  | {
      valid: false;
      reason: "EXPIRED_OR_INVALID" | "MAX_ATTEMPTS_EXCEEDED" | "ALREADY_USED" | "INVALID_CODE";
      remainingAttempts?: number;
    };

function hashOtpCode(code: string, salt: string): string {
  const secret = getSigningSecret();
  return createHmac("sha256", secret).update(`${salt}:${code}`).digest("hex");
}

/**
 * In-memory bounded OTP challenge store ensuring single-use enforcement,
 * attempt caps, resend cooldowns, and invalidation of prior challenges per email.
 * Never persists OTP hashes or secrets to Google Sheets or Google Docs.
 */
export class OtpChallengeManager {
  private readonly challenges = new Map<string, OtpChallengeRecord>();
  private readonly activeByEmail = new Map<string, string>();
  private readonly lastSentAtByEmail = new Map<string, number>();
  private readonly maxEntries: number;

  constructor(maxEntries = 2000) {
    this.maxEntries = maxEntries;
  }

  private pruneExpired(now = Date.now()): void {
    for (const [id, record] of this.challenges.entries()) {
      if (now > record.expiresAtMs || record.consumed) {
        if (now - record.createdAtMs > OTP_TTL_SECONDS * 1000) {
          this.challenges.delete(id);
        }
      }
    }
    if (this.challenges.size > this.maxEntries) {
      const oldest = this.challenges.keys().next().value;
      if (oldest) this.challenges.delete(oldest);
    }
  }

  public issueChallenge(options: {
    email: string;
    purpose: "login" | "email_verification" | "account_recovery";
    now?: number;
    onDeliverCode?: (email: string, code: string) => void | Promise<void>;
  }): { result: OtpIssueResult; devCodeForDelivery?: string } {
    const now = options.now ?? Date.now();
    const email = options.email.trim().toLowerCase();
    this.pruneExpired(now);

    const lastSent = this.lastSentAtByEmail.get(email);
    if (lastSent && now - lastSent < OTP_RESEND_COOLDOWN_MS) {
      const retryAfterSeconds = Math.ceil((OTP_RESEND_COOLDOWN_MS - (now - lastSent)) / 1000);
      return {
        result: {
          challengeToken: "",
          expiresInSeconds: OTP_TTL_SECONDS,
          cooldownActive: true,
          retryAfterSeconds,
        },
      };
    }

    // Invalidate previous active OTP challenge for this email
    const previousId = this.activeByEmail.get(email);
    if (previousId) {
      const prev = this.challenges.get(previousId);
      if (prev) {
        prev.consumed = true;
      }
    }

    const code = String(randomInt(100000, 1000000));
    const salt = randomBytes(16).toString("hex");
    const challengeId = randomUUID();
    const otpHash = hashOtpCode(code, salt);

    const record: OtpChallengeRecord = {
      challengeId,
      email,
      purpose: options.purpose,
      salt,
      otpHash,
      attempts: 0,
      consumed: false,
      createdAtMs: now,
      expiresAtMs: now + OTP_TTL_SECONDS * 1000,
    };

    this.challenges.set(challengeId, record);
    this.activeByEmail.set(email, challengeId);
    this.lastSentAtByEmail.set(email, now);

    const cookiePayload: SignedOtpCookiePayload = {
      challengeId,
      email,
      purpose: options.purpose,
      exp: Math.floor((now + OTP_TTL_SECONDS * 1000) / 1000),
    };

    if (options.onDeliverCode) {
      void options.onDeliverCode(email, code);
    }

    return {
      result: {
        challengeToken: signPayload(cookiePayload),
        expiresInSeconds: OTP_TTL_SECONDS,
        cooldownActive: false,
        retryAfterSeconds: 0,
      },
      devCodeForDelivery: code,
    };
  }

  public verifyChallenge(options: {
    challengeToken: string;
    email: string;
    code: string;
    now?: number;
  }): OtpVerifyOutcome {
    const now = options.now ?? Date.now();
    const email = options.email.trim().toLowerCase();
    const signed = verifySignedPayload<SignedOtpCookiePayload>(options.challengeToken);

    if (!signed || signed.email !== email) {
      return { valid: false, reason: "EXPIRED_OR_INVALID" };
    }

    const record = this.challenges.get(signed.challengeId);
    if (!record || record.email !== email) {
      return { valid: false, reason: "EXPIRED_OR_INVALID" };
    }

    if (record.consumed) {
      return { valid: false, reason: "ALREADY_USED" };
    }

    if (now > record.expiresAtMs) {
      record.consumed = true;
      return { valid: false, reason: "EXPIRED_OR_INVALID" };
    }

    if (this.activeByEmail.get(email) !== record.challengeId) {
      record.consumed = true;
      return { valid: false, reason: "EXPIRED_OR_INVALID" };
    }

    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      record.consumed = true;
      return { valid: false, reason: "MAX_ATTEMPTS_EXCEEDED" };
    }

    const candidateHash = hashOtpCode(options.code.trim(), record.salt);
    const actualBuf = Buffer.from(record.otpHash, "hex");
    const candidateBuf = Buffer.from(candidateHash, "hex");

    const matches =
      actualBuf.length === candidateBuf.length && timingSafeEqual(actualBuf, candidateBuf);

    if (!matches) {
      record.attempts += 1;
      if (record.attempts >= OTP_MAX_ATTEMPTS) {
        record.consumed = true;
        return { valid: false, reason: "MAX_ATTEMPTS_EXCEEDED", remainingAttempts: 0 };
      }
      return {
        valid: false,
        reason: "INVALID_CODE",
        remainingAttempts: OTP_MAX_ATTEMPTS - record.attempts,
      };
    }

    record.consumed = true;
    this.activeByEmail.delete(email);
    return {
      valid: true,
      email: record.email,
      purpose: record.purpose,
    };
  }

  public clear(): void {
    this.challenges.clear();
    this.activeByEmail.clear();
    this.lastSentAtByEmail.clear();
  }
}

export const otpChallengeManager = new OtpChallengeManager();
export const OTP_CHALLENGE_COOKIE = "wp_otp_challenge";
