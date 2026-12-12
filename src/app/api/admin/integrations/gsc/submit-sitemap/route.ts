import { NextResponse } from "next/server";
import { handleAdminApiError } from "@/lib/http/api-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { requirePermission } from "@/services/auth.service";
import { submitSitemapToGsc } from "@/services/integrations.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const ctx = await requirePermission("settings", "edit");
    const result = await submitSitemapToGsc(ctx.user.email);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
