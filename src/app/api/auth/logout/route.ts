import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth/session";
import { assertSameOrigin } from "@/lib/security/csrf";
import { auditLogsRepository } from "@/repositories/audit-logs.repository";
import { getCurrentAuthContext, handleAuthRouteError } from "@/services/auth.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const ctx = await getCurrentAuthContext();
    await clearSessionCookie();

    if (ctx) {
      await auditLogsRepository
        .recordEvent({
          actorUserId: ctx.user.id,
          action: "USER_LOGOUT",
          entityType: "Users",
          entityId: ctx.user.id,
          summary: "Signed out of current session.",
          requestId: "",
        })
        .catch(() => undefined);
    }

    return NextResponse.json(
      { authenticated: false },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleAuthRouteError(error);
  }
}
