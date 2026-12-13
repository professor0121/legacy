import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin } from "@/lib/security/csrf";
import { authRateLimiter, getClientIp } from "@/lib/security/rate-limit";
import { handleAuthRouteError } from "@/services/auth.service";
import { recordContactInquiry } from "@/services/inquiries.service";

const contactSchema = z.object({
  name: z.string().trim().min(1, "Please enter your name.").max(120),
  email: z.string().trim().email("Please enter a valid email address."),
  subject: z.string().trim().min(2, "Please enter a subject.").max(200),
  message: z.string().trim().min(5, "Message must be at least 5 characters.").max(4000),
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
    const inquiry = await recordContactInquiry(body);

    return NextResponse.json(
      {
        id: inquiry.id,
        message: "Thank you for reaching out. Your message has been saved and delivered to our team.",
      },
      { status: 201 }
    );
  } catch (error) {
    return handleAuthRouteError(error);
  }
}
