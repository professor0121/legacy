import { NextResponse } from "next/server";
import { z } from "zod";
import { handleAdminApiError } from "@/lib/http/api-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { auditLogsRepository } from "@/repositories/audit-logs.repository";
import { requirePermission } from "@/services/auth.service";
import {
  getPublicSmtpSettings,
  saveSmtpSettings,
  smtpSettingsSchema,
} from "@/services/email.service";

export const dynamic = "force-dynamic";

const patchEmailSettingsSchema = smtpSettingsSchema.extend({
  password: z.string().optional(),
});

export async function GET() {
  try {
    await requirePermission("settings", "view");
    const settings = await getPublicSmtpSettings();
    return NextResponse.json(
      { settings },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    assertSameOrigin(request);
    const ctx = await requirePermission("settings", "edit");
    const body = patchEmailSettingsSchema.parse(await request.json());

    const settings = await saveSmtpSettings(body, ctx.user.email);

    await auditLogsRepository.recordEvent({
      actorUserId: ctx.user.id,
      action: "EMAIL_SETTINGS_UPDATED",
      entityType: "EmailSettings",
      entityId: "smtp",
      summary: `Updated SMTP settings (host=${settings.host || "unset"}).`,
      requestId: "",
    });

    return NextResponse.json({ settings }, { status: 200 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
