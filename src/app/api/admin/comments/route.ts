import { NextResponse } from "next/server";
import { handleAdminApiError } from "@/lib/http/api-error";
import { commentsRepository } from "@/repositories/comments.repository";
import { postsRepository } from "@/repositories/posts.repository";
import { requirePermission } from "@/services/auth.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requirePermission("posts", "view");
    const [comments, posts] = await Promise.all([
      commentsRepository.listAll({ bypassCache: true }),
      postsRepository.listAll({ bypassCache: true }),
    ]);

    const postMap = new Map(posts.map((p) => [p.id, p.title]));
    const enriched = comments
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((c) => ({
        ...c,
        postTitle: postMap.get(c.postId) ?? c.postId,
      }));

    return NextResponse.json(
      { comments: enriched },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}
