import { NextResponse } from "next/server";
import { handleAdminApiError } from "@/lib/http/api-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { requirePermission } from "@/services/auth.service";
import { duplicatePost } from "@/services/content.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    const ctx = await requirePermission("posts", "create");
    const { id } = await context.params;
    const duplicated = await duplicatePost(ctx, id);
    return NextResponse.json({ post: duplicated }, { status: 201 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
