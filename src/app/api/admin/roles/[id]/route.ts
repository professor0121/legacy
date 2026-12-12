import { NextResponse } from "next/server";
import { z } from "zod";
import { ConcurrencyConflictError } from "@/lib/google/concurrency";
import { assertSameOrigin } from "@/lib/security/csrf";
import { auditLogsRepository } from "@/repositories/audit-logs.repository";
import { RecordNotFoundError } from "@/repositories/base.repository";
import { rolesRepository } from "@/repositories/roles.repository";
import { usersRepository } from "@/repositories/users.repository";
import { rolePermissionsMatrixSchema } from "@/schemas/user.schema";
import {
  AuthorizationError,
  handleAuthRouteError,
  requirePermission,
} from "@/services/auth.service";

const updateRoleSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  description: z.string().max(500).optional(),
  permissions: rolePermissionsMatrixSchema.optional(),
  expectedVersion: z.number().int().min(1),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    const { id } = await context.params;
    const ctx = await requirePermission("users", "edit");

    const target = await rolesRepository.findByKey(id, { bypassCache: true });
    if (!target) {
      return NextResponse.json({ error: "Role not found." }, { status: 404 });
    }

    if (target.name.trim().toLowerCase() === "super admin" && !ctx.isSuperAdmin) {
      throw new AuthorizationError(403, "Only a Super Admin can modify the Super Admin role.");
    }

    const body = updateRoleSchema.parse(await request.json());
    const updated = await rolesRepository.update(id, {
      name: target.isSystemRole ? target.name : body.name,
      description: body.description,
      permissions: body.permissions,
      expectedVersion: body.expectedVersion,
    });

    await auditLogsRepository.recordEvent({
      actorUserId: ctx.user.id,
      action: "ROLE_UPDATED",
      entityType: "Roles",
      entityId: updated.id,
      summary: `Updated role "${updated.name}" (v${updated.version}).`,
      requestId: "",
    });

    return NextResponse.json({ role: updated }, { status: 200 });
  } catch (error) {
    if (error instanceof ConcurrencyConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    if (error instanceof RecordNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    return handleAuthRouteError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    const { id } = await context.params;
    const ctx = await requirePermission("users", "delete");

    const target = await rolesRepository.findByKey(id, { bypassCache: true });
    if (!target) {
      return NextResponse.json({ error: "Role not found." }, { status: 404 });
    }

    if (target.isSystemRole) {
      return NextResponse.json(
        { error: "System roles cannot be deleted." },
        { status: 400 }
      );
    }

    const users = await usersRepository.listAll({ bypassCache: true });
    if (users.some((u) => u.roleIds.includes(id))) {
      return NextResponse.json(
        { error: "Cannot delete a role currently assigned to users." },
        { status: 409 }
      );
    }

    await rolesRepository.deleteByKey(id);

    await auditLogsRepository.recordEvent({
      actorUserId: ctx.user.id,
      action: "ROLE_DELETED",
      entityType: "Roles",
      entityId: id,
      summary: `Deleted custom role "${target.name}".`,
      requestId: "",
    });

    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    return handleAuthRouteError(error);
  }
}
