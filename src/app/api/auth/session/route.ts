import { NextResponse } from "next/server";
import { sanitizePublicUser } from "@/lib/auth/rbac";
import { getCurrentAuthContext } from "@/services/auth.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const ctx = await getCurrentAuthContext();
  if (!ctx) {
    return NextResponse.json(
      { authenticated: false },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  }

  return NextResponse.json(
    {
      authenticated: true,
      user: sanitizePublicUser(ctx.user),
      roles: ctx.roles.map((r) => ({ id: r.id, name: r.name })),
      permissions: ctx.permissions,
      isSuperAdmin: ctx.isSuperAdmin,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}
