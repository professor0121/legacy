import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAllowedAdminEmails, getServerEnv } from "@/config/env";
import { OTP_CHALLENGE_COOKIE, otpChallengeManager } from "@/lib/auth/otp";
import { assertSameOrigin } from "@/lib/security/csrf";
import { authRateLimiter, getClientIp } from "@/lib/security/rate-limit";
import { usersRepository } from "@/repositories/users.repository";
import { handleAuthRouteError } from "@/services/auth.service";
import { isSmtpReady, sendTemplatedEmail } from "@/services/email.service";

const otpRequestSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  purpose: z.enum(["login", "email_verification", "account_recovery"]).default("login"),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const ip = getClientIp(request);
    const ipLimit = authRateLimiter.check(`otp:req:ip:${ip}`, 10, 15 * 60 * 1000);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: "Too many verification requests. Please wait before retrying." },
        {
          status: 429,
          headers: { "Retry-After": String(ipLimit.retryAfterSeconds) },
        }
      );
    }

    const body = otpRequestSchema.parse(await request.json());
    const emailLimit = authRateLimiter.check(`otp:req:email:${body.email}`, 5, 15 * 60 * 1000);
    if (!emailLimit.allowed) {
      return NextResponse.json(
        { error: "Too many verification requests. Please wait before retrying." },
        {
          status: 429,
          headers: { "Retry-After": String(emailLimit.retryAfterSeconds) },
        }
      );
    }

    // Check eligibility internally without leaking account existence in response
    const allowedEmails = getAllowedAdminEmails();
    const existingUser = await usersRepository
      .findByEmail(body.email, { bypassCache: true })
      .catch(() => null);

    const eligible =
      allowedEmails.includes(body.email) ||
      (existingUser !== null && existingUser.status === "active");

    if (eligible) {
      const env = getServerEnv();
      const { result, devCodeForDelivery } = otpChallengeManager.issueChallenge({
        email: body.email,
        purpose: body.purpose,
      });

      if (!result.cooldownActive && result.challengeToken) {
        if (devCodeForDelivery) {
          const smtpConfigured = await isSmtpReady().catch(() => false);
          let deliveredByEmail = false;
          if (smtpConfigured) {
            try {
              const delivery = await sendTemplatedEmail({
                to: body.email,
                template: body.purpose === "account_recovery" ? "account_recovery" : "otp",
                params: { code: devCodeForDelivery, expiresMinutes: 10 },
              });
              deliveredByEmail = delivery.sent;
            } catch (smtpError) {
              console.error(
                "[OTP] Failed to deliver verification code via SMTP:",
                smtpError instanceof Error ? smtpError.message : smtpError
              );
            }
          }
          if (!deliveredByEmail && env.NODE_ENV === "development") {
            // Development-only stdout fallback when SMTP is unconfigured or fails
            console.info(`[DEV OTP] Verification code issued for ${body.email}: ${devCodeForDelivery}`);
          }
        }

        const store = await cookies();
        store.set(OTP_CHALLENGE_COOKIE, result.challengeToken, {
          httpOnly: true,
          secure: env.NODE_ENV === "production",
          sameSite: "lax",
          path: "/",
          maxAge: result.expiresInSeconds,
        });
      }
    }

    // Constant uniform message prevents account enumeration
    return NextResponse.json(
      {
        message: "If this email is eligible, a verification code has been issued.",
        expiresInSeconds: 600,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleAuthRouteError(error);
  }
}
