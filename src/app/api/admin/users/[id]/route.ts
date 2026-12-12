import { NextResponse } from "next/server";
import { z } from "zod";
import { sanitizePublicUser } from "@/lib/auth/rbac";
import { ConcurrencyConflictError } from "@/lib/google/concurrency";
import { assertSameOrigin } from "@/lib/security/csrf";
import { auditLogsRepository } from "@/repositories/audit-logs.repository";
import { RecordNotFoundError } from "@/repositories/base.repository";
import { rolesRepository } from "@/repositories/roles.repository";
import { usersRepository } from "@/repositories/users.repository";
import { uuidSchema } from "@/schemas/google-record.schema";
import { userStatusSchema } from "@/schemas/user.schema";
import {
  AuthorizationError,
  handleAuthRouteError,
  requirePermission,
} from "@/services/auth.service";

const updateUserPayloadSchema = z.object({
  displayName: z.string().min(1).max(150).optional(),
  bio: z.string().max(1000).optional(),
  roleIds: z.array(uuidSchema).optional(),
  status: userStatusSchema.optional(),
  forceLogoutAll: z.boolean().optional(),
  expectedVersion: z.number().int().min(1),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    const { id } = await context.params;
    const ctx = await requirePermission("users", "edit", id);
    const body = updateUserPayloadSchema.parse(await request.json());

    const target = await usersRepository.findByKey(id, { bypassCache: true });
    if (!target) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    if (body.roleIds !== undefined) {
      const allRoles = await rolesRepository.listAll({ bypassCache: true });
      const roleMap = new Map(allRoles.map((r) => [r.id, r]));

      for (const roleId of body.roleIds) {
        const role = roleMap.get(roleId);
        if (!role) {
          return NextResponse.json({ error: `Invalid roleId: ${roleId}` }, { status: 400 });
        }
        if (!ctx.isSuperAdmin && role.name.trim().toLowerCase() === "super admin") {
          throw new AuthorizationError(
            403,
            "Only a Super Admin can assign the Super Admin role."
          );
        }
      }
    }

    // Prevent self-suspension or removing one's own Super Admin access inadvertently
    if (target.id === ctx.user.id && body.status && body.status !== "active") {
      return NextResponse.json(
        { error: "You cannot suspend your own account." },
        { status: 400 }
      );
    }

    const updated = await usersRepository.update(target.id, {
      displayName: body.displayName,
      bio: body.bio,
      roleIds: body.roleIds,
      status: body.status,
      sessionVersion: body.forceLogoutAll ? target.sessionVersion + 1 : target.sessionVersion,
      expectedVersion: body.expectedVersion,
    });

    await auditLogsRepository.recordEvent({
      actorUserId: ctx.user.id,
      action: body.forceLogoutAll ? "USER_UPDATED_AND_REVOKED" : "USER_UPDATED",
      entityType: "Users",
      entityId: updated.id,
      summary: `Updated user ${updated.email} (v${updated.version}).`,
      requestId: "",
    });

    return NextResponse.json({ user: sanitizePublicUser(updated) }, { status: 200 });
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
    const ctx = await requirePermission("users", "delete", id);

    if (id === ctx.user.id) {
      return NextResponse.json(
        { error: "You cannot delete your own account." },
        { status: 400 }
      );
    }

    await usersRepository.deleteByKey(id);

    await auditLogsRepository.recordEvent({
      actorUserId: ctx.user.id,
      action: "USER_DELETED",
      entityType: "Users",
      entityId: id,
      summary: `Deleted user ${id}.`,
      requestId: "",
    });

    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    if (error instanceof RecordNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    return handleAuthRouteError(error);
  }
}
