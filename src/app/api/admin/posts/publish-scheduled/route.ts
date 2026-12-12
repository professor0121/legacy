import { NextResponse } from "next/server";
import { handleAdminApiError } from "@/lib/http/api-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { requirePermission } from "@/services/auth.service";
import { publishDueScheduledPosts } from "@/services/content.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requirePermission("posts", "publish");
    const published = await publishDueScheduledPosts();
    return NextResponse.json(
      { publishedCount: published.length, posts: published },
      { status: 200 }
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}
