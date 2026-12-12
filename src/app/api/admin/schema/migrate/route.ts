import { NextResponse } from "next/server";
import { checkGoogleWorkspaceConfig } from "@/config/env";
import { runSchemaMigrations, validateWorkbookSchema } from "@/lib/google/migrations";
import { assertSameOrigin } from "@/lib/security/csrf";
import { auditLogsRepository } from "@/repositories/audit-logs.repository";
import { handleAuthRouteError, requirePermission } from "@/services/auth.service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const ctx = await requirePermission("settings", "edit");

    const config = checkGoogleWorkspaceConfig();
    if (!config.configured) {
      return NextResponse.json(
        { error: "Google Workspace is not fully configured.", missingKeys: config.missingKeys },
        { status: 400 }
      );
    }

    const migration = await runSchemaMigrations(undefined, "Admin API schema migration");
    const validation = await validateWorkbookSchema();

    await auditLogsRepository.recordEvent({
      actorUserId: ctx.user.id,
      action: "SCHEMA_MIGRATION_RUN",
      entityType: "SchemaMigrations",
      entityId: migration.schemaVersion,
      summary: `Executed schema migration v${migration.schemaVersion} (createdTabs=${migration.createdTabs.length}).`,
      requestId: "",
    });

    return NextResponse.json({ migration, validation }, { status: 200 });
  } catch (error) {
    return handleAuthRouteError(error);
  }
}
