import { NextResponse } from "next/server";
import { handleAdminApiError } from "@/lib/http/api-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { createCourseInputSchema } from "@/schemas/course.schema";
import { requirePermission } from "@/services/auth.service";
import { createCourse, listAllCoursesForAdmin } from "@/services/courses.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const ctx = await requirePermission("posts", "view");
    const courses = await listAllCoursesForAdmin(ctx);
    return NextResponse.json({ courses }, { status: 200, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const ctx = await requirePermission("posts", "create");
    const payload = createCourseInputSchema.parse(await request.json());
    const course = await createCourse(ctx, payload);
    return NextResponse.json({ course }, { status: 201 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
