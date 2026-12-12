import { NextResponse } from "next/server";
import { z } from "zod";
import { handleAdminApiError } from "@/lib/http/api-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { postsRepository } from "@/repositories/posts.repository";
import { requirePermission } from "@/services/auth.service";
import { restorePostRevision } from "@/services/content.service";
import { getContentRevisionHistory } from "@/services/revisions.service";

export const dynamic = "force-dynamic";

const restoreSchema = z.object({
  snapshotFileId: z.string().min(1),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission("posts", "view");
    const { id } = await context.params;
    const post = await postsRepository.findByKey(id, { bypassCache: true });
    if (!post) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }

    const history = await getContentRevisionHistory({
      entityType: "post",
      entityId: post.id,
      contentDocId: post.contentDocId,
    });
    return NextResponse.json(history, { status: 200, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    const ctx = await requirePermission("posts", "view");
    const { id } = await context.params;
    const body = restoreSchema.parse(await request.json());
    const restored = await restorePostRevision(ctx, id, body.snapshotFileId);
    return NextResponse.json({ post: restored }, { status: 200 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
