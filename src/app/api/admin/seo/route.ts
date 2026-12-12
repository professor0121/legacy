import { NextResponse } from "next/server";
import { handleAdminApiError } from "@/lib/http/api-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { auditLogsRepository } from "@/repositories/audit-logs.repository";
import { seoSettingsRepository } from "@/repositories/settings.repository";
import { requirePermission } from "@/services/auth.service";
import { getGlobalSeoConfig, globalSeoConfigSchema } from "@/services/seo.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requirePermission("settings", "view");
    const seo = await getGlobalSeoConfig();
    return NextResponse.json({ seo }, { status: 200, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    assertSameOrigin(request);
    const ctx = await requirePermission("settings", "edit");
    const body = globalSeoConfigSchema.parse(await request.json());

    await seoSettingsRepository.setJson("defaults", body, ctx.user.email);

    await auditLogsRepository.recordEvent({
      actorUserId: ctx.user.id,
      action: "SEO_SETTINGS_UPDATED",
      entityType: "SEOSettings",
      entityId: "defaults",
      summary: `Updated global SEO defaults (robotsIndex=${body.robotsIndex}).`,
      requestId: "",
    });

    return NextResponse.json({ seo: body }, { status: 200 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
