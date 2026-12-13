import { NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/security/csrf";
import { authRateLimiter, getClientIp } from "@/lib/security/rate-limit";
import { courseEnrollmentSchema } from "@/schemas/course.schema";
import { handleAuthRouteError } from "@/services/auth.service";
import { enrollInCourse } from "@/services/courses.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const ip = getClientIp(request);
    const limit = authRateLimiter.check(`course:enroll:ip:${ip}`, 10, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many enrollment requests. Please wait before trying again." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const body = courseEnrollmentSchema.parse(await request.json());
    const enrollment = await enrollInCourse(body);

    return NextResponse.json(
      {
        enrollment,
        message: `You're enrolled in "${enrollment.courseTitle}". Start Lesson 1 below!`,
      },
      { status: 201 }
    );
  } catch (error) {
    return handleAuthRouteError(error);
  }
}
