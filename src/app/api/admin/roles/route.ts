import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin } from "@/lib/security/csrf";
import { auditLogsRepository } from "@/repositories/audit-logs.repository";
import { rolesRepository } from "@/repositories/roles.repository";
import { rolePermissionsMatrixSchema } from "@/schemas/user.schema";
import {
  AuthorizationError,
  handleAuthRouteError,
  requirePermission,
} from "@/services/auth.service";

export const dynamic = "force-dynamic";

const createRoleSchema = z.object({
  name: z.string().min(2).max(100),
  description: z.string().max(500).default(""),
  permissions: rolePermissionsMatrixSchema,
});

export async function GET() {
  try {
    await requirePermission("users", "view");
    const roles = await rolesRepository.listAll({ bypassCache: true });
    return NextResponse.json({ roles }, { status: 200, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleAuthRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const ctx = await requirePermission("users", "create");
    if (!ctx.isSuperAdmin && !ctx.permissions.settings.edit) {
      throw new AuthorizationError(
        403,
        "Creating roles requires Super Admin or settings:edit permission."
      );
    }

    const body = createRoleSchema.parse(await request.json());
    const existing = await rolesRepository.findByName(body.name);
    if (existing) {
      return NextResponse.json(
        { error: `Role "${body.name}" already exists.` },
        { status: 409 }
      );
    }

    const created = await rolesRepository.create({
      name: body.name,
      description: body.description,
      permissions: body.permissions,
      isSystemRole: false,
    });

    await auditLogsRepository.recordEvent({
      actorUserId: ctx.user.id,
      action: "ROLE_CREATED",
      entityType: "Roles",
      entityId: created.id,
      summary: `Created custom role "${created.name}".`,
      requestId: "",
    });

    return NextResponse.json({ role: created }, { status: 201 });
  } catch (error) {
    return handleAuthRouteError(error);
  }
}
