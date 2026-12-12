import { NextResponse } from "next/server";
import { z } from "zod";
import { handleAdminApiError } from "@/lib/http/api-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { auditLogsRepository } from "@/repositories/audit-logs.repository";
import { commentsRepository } from "@/repositories/comments.repository";
import { commentStatusSchema } from "@/schemas/operations.schema";
import { requirePermission } from "@/services/auth.service";

const moderateSchema = z.object({
  status: commentStatusSchema,
  expectedVersion: z.number().int().min(1),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    const ctx = await requirePermission("posts", "edit");
    const { id } = await context.params;
    const body = moderateSchema.parse(await request.json());

    const updated = await commentsRepository.updateStatus(id, body.status, body.expectedVersion);

    await auditLogsRepository.recordEvent({
      actorUserId: ctx.user.id,
      action: "COMMENT_MODERATED",
      entityType: "Comments",
      entityId: updated.id,
      summary: `Set comment status to ${updated.status}.`,
      requestId: "",
    });

    return NextResponse.json({ comment: updated }, { status: 200 });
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
    await commentsRepository.deleteByKey(id);

    await auditLogsRepository.recordEvent({
      actorUserId: ctx.user.id,
      action: "COMMENT_DELETED",
      entityType: "Comments",
      entityId: id,
      summary: `Deleted comment ${id}.`,
      requestId: "",
    });

    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
