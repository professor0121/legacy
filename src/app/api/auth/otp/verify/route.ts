import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { OTP_CHALLENGE_COOKIE, otpChallengeManager } from "@/lib/auth/otp";
import { sanitizePublicUser } from "@/lib/auth/rbac";
import { assertSameOrigin } from "@/lib/security/csrf";
import { authRateLimiter, getClientIp } from "@/lib/security/rate-limit";
import {
  handleAuthRouteError,
  revokeAllUserSessions,
  signInVerifiedEmail,
} from "@/services/auth.service";

const otpVerifySchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  code: z.string().trim().regex(/^\d{6}$/, "Verification code must be 6 digits."),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const ip = getClientIp(request);
    const ipLimit = authRateLimiter.check(`otp:verify:ip:${ip}`, 15, 15 * 60 * 1000);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: "Too many verification attempts. Please try again later." },
        {
          status: 429,
          headers: { "Retry-After": String(ipLimit.retryAfterSeconds) },
        }
      );
    }

    const body = otpVerifySchema.parse(await request.json());
    const cookieStore = await cookies();
    const challengeToken = cookieStore.get(OTP_CHALLENGE_COOKIE)?.value;

    if (!challengeToken) {
      return NextResponse.json(
        { error: "Verification challenge expired or missing." },
        { status: 400 }
      );
    }

    const outcome = otpChallengeManager.verifyChallenge({
      challengeToken,
      email: body.email,
      code: body.code,
    });

    if (!outcome.valid) {
      if (
        outcome.reason === "MAX_ATTEMPTS_EXCEEDED" ||
        outcome.reason === "EXPIRED_OR_INVALID" ||
        outcome.reason === "ALREADY_USED"
      ) {
        cookieStore.delete(OTP_CHALLENGE_COOKIE);
      }

      const status = outcome.reason === "MAX_ATTEMPTS_EXCEEDED" ? 429 : 401;
      return NextResponse.json(
        {
          error: "Invalid or expired verification code.",
          reason: outcome.reason,
          remainingAttempts: outcome.remainingAttempts,
        },
        { status }
      );
    }

    cookieStore.delete(OTP_CHALLENGE_COOKIE);

    const authCtx = await signInVerifiedEmail({
      email: outcome.email,
      authProvider: "otp",
    });

    if (outcome.purpose === "account_recovery") {
      await revokeAllUserSessions(authCtx.user.id, authCtx.user.id);
      const refreshed = await signInVerifiedEmail({
        email: outcome.email,
        authProvider: "otp",
      });
      return NextResponse.json(
        {
          authenticated: true,
          user: sanitizePublicUser(refreshed.user),
          recoveryCompleted: true,
        },
        { status: 200, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      {
        authenticated: true,
        user: sanitizePublicUser(authCtx.user),
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleAuthRouteError(error);
  }
}
