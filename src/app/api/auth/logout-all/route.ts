import { NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/security/csrf";
import {
  handleAuthRouteError,
  requireAuth,
  revokeAllUserSessions,
} from "@/services/auth.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const ctx = await requireAuth();
    await revokeAllUserSessions(ctx.user.id, ctx.user.id);

    return NextResponse.json(
      { authenticated: false, revokedAll: true },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleAuthRouteError(error);
  }
}
