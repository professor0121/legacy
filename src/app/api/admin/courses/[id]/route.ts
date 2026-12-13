import { NextResponse } from "next/server";
import { handleAdminApiError } from "@/lib/http/api-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { updateCourseInputSchema } from "@/schemas/course.schema";
import { requirePermission } from "@/services/auth.service";
import { deleteCourse, getCourseForAdmin, updateCourse } from "@/services/courses.service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requirePermission("posts", "view");
    const { id } = await context.params;
    const course = await getCourseForAdmin(ctx, id);
    return NextResponse.json({ course }, { status: 200, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    const ctx = await requirePermission("posts", "edit");
    const { id } = await context.params;
    const payload = updateCourseInputSchema.parse(await request.json());
    const course = await updateCourse(ctx, id, payload);
    return NextResponse.json({ course }, { status: 200 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    const ctx = await requirePermission("posts", "delete");
    const { id } = await context.params;
    await deleteCourse(ctx, id);
    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
