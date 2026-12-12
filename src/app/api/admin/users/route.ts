import { NextResponse } from "next/server";
import { sanitizePublicUser } from "@/lib/auth/rbac";
import { assertSameOrigin } from "@/lib/security/csrf";
import { auditLogsRepository } from "@/repositories/audit-logs.repository";
import { rolesRepository } from "@/repositories/roles.repository";
import { usersRepository } from "@/repositories/users.repository";
import { createUserInputSchema } from "@/schemas/user.schema";
import {
  AuthorizationError,
  handleAuthRouteError,
  requirePermission,
} from "@/services/auth.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requirePermission("users", "view");
    const [users, roles] = await Promise.all([
      usersRepository.listAll({ bypassCache: true }),
      rolesRepository.listAll({ bypassCache: true }),
    ]);

    return NextResponse.json(
      {
        users: users.map(sanitizePublicUser),
        roles,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleAuthRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const ctx = await requirePermission("users", "create");
    const parsed = createUserInputSchema.parse(await request.json());

    const allRoles = await rolesRepository.listAll({ bypassCache: true });
    const roleMap = new Map(allRoles.map((r) => [r.id, r]));

    for (const roleId of parsed.roleIds ?? []) {
      const role = roleMap.get(roleId);
      if (!role) {
        return NextResponse.json({ error: `Invalid roleId: ${roleId}` }, { status: 400 });
      }
      if (!ctx.isSuperAdmin && role.name.trim().toLowerCase() === "super admin") {
        throw new AuthorizationError(403, "Only a Super Admin can assign the Super Admin role.");
      }
    }

    const created = await usersRepository.create(parsed);

    await auditLogsRepository.recordEvent({
      actorUserId: ctx.user.id,
      action: "USER_CREATED",
      entityType: "Users",
      entityId: created.id,
      summary: `Created user ${created.email} with ${created.roleIds.length} role(s).`,
      requestId: "",
    });

    return NextResponse.json(
      { user: sanitizePublicUser(created) },
      { status: 201 }
    );
  } catch (error) {
    return handleAuthRouteError(error);
  }
}
