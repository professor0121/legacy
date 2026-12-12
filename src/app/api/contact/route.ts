import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin } from "@/lib/security/csrf";
import { authRateLimiter, getClientIp } from "@/lib/security/rate-limit";
import { auditLogsRepository } from "@/repositories/audit-logs.repository";
import { handleAuthRouteError } from "@/services/auth.service";

const contactSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email(),
  subject: z.string().trim().min(2).max(200),
  message: z.string().trim().min(5).max(4000),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const ip = getClientIp(request);
    const limit = authRateLimiter.check(`contact:ip:${ip}`, 5, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many messages sent. Please wait before trying again." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const body = contactSchema.parse(await request.json());

    await auditLogsRepository
      .recordEvent({
        actorUserId: "public-visitor",
        action: "CONTACT_FORM_SUBMITTED",
        entityType: "Contact",
        entityId: body.email,
        summary: `Contact inquiry from ${body.name}: ${body.subject}`,
        requestId: "",
      })
      .catch(() => undefined);

    return NextResponse.json(
      { message: "Thank you for reaching out. Your message has been received." },
      { status: 201 }
    );
  } catch (error) {
    return handleAuthRouteError(error);
  }
}
