import { NextResponse } from "next/server";
import { z } from "zod";
import { handleAdminApiError } from "@/lib/http/api-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { auditLogsRepository } from "@/repositories/audit-logs.repository";
import { redirectsRepository } from "@/repositories/redirects.repository";
import { requirePermission } from "@/services/auth.service";

const updateRedirectSchema = z.object({
  sourcePath: z.string().min(1).optional(),
  destinationUrl: z.string().optional(),
  statusCode: z
    .union([z.literal(301), z.literal(302), z.literal(307), z.literal(308), z.literal(410)])
    .optional(),
  isActive: z.boolean().optional(),
  expectedVersion: z.number().int().min(1),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    const ctx = await requirePermission("settings", "edit");
    const { id } = await context.params;
    const body = updateRedirectSchema.parse(await request.json());
    const updated = await redirectsRepository.update(id, body);

    await auditLogsRepository.recordEvent({
      actorUserId: ctx.user.id,
      action: "REDIRECT_UPDATED",
      entityType: "Redirects",
      entityId: updated.id,
      summary: `Updated redirect ${updated.sourcePath} (active=${updated.isActive}).`,
      requestId: "",
    });

    return NextResponse.json({ redirect: updated }, { status: 200 });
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
    const ctx = await requirePermission("settings", "delete");
    const { id } = await context.params;
    await redirectsRepository.deleteByKey(id);

    await auditLogsRepository.recordEvent({
      actorUserId: ctx.user.id,
      action: "REDIRECT_DELETED",
      entityType: "Redirects",
      entityId: id,
      summary: `Deleted redirect rule ${id}.`,
      requestId: "",
    });

    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
