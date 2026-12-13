import { NextResponse } from "next/server";
import { z } from "zod";
import { workspacePublicCache } from "@/lib/cache/memory-cache";
import { listFilesByNamePrefix } from "@/lib/google/drive.client";
import { handleAdminApiError } from "@/lib/http/api-error";
import { backgroundJobQueue } from "@/lib/queue/async-job-queue";
import { assertSameOrigin } from "@/lib/security/csrf";
import { auditLogsRepository } from "@/repositories/audit-logs.repository";
import { siteSettingsRepository } from "@/repositories/settings.repository";
import { requirePermission } from "@/services/auth.service";
import { createWorkspaceBackupSnapshot } from "@/services/backup.service";
import { runWorkspaceIntegrityCheck } from "@/services/integrity.service";

export const dynamic = "force-dynamic";

const maintenanceActionSchema = z.object({
  action: z.enum(["backup_to_drive", "clear_cache", "integrity_check"]),
});

export async function GET() {
  try {
    await requirePermission("settings", "view");
    const folders = await siteSettingsRepository
      .getJson<{ backups?: string }>("drive_folders", { bypassCache: true })
      .catch(() => null);

    const backupFiles = folders?.backups
      ? await listFilesByNamePrefix(folders.backups, "workspacepress-backup-", 20).catch(() => [])
      : [];

    return NextResponse.json(
      {
        backups: backupFiles,
        cache: workspacePublicCache.stats(),
        recentJobs: backgroundJobQueue.listRecent().slice(0, 15),
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const ctx = await requirePermission("settings", "edit");
    const body = maintenanceActionSchema.parse(await request.json());

    if (body.action === "clear_cache") {
      workspacePublicCache.clear();
      await auditLogsRepository.recordEvent({
        actorUserId: ctx.user.id,
        action: "CACHE_CLEARED",
        entityType: "System",
        entityId: "public-cache",
        summary: "Cleared bounded public server cache.",
        requestId: "",
      });
      return NextResponse.json({ cleared: true, cache: workspacePublicCache.stats() });
    }

    if (body.action === "integrity_check") {
      const report = await runWorkspaceIntegrityCheck();
      return NextResponse.json({ integrity: report });
    }

    const result = await createWorkspaceBackupSnapshot({ uploadToDrive: true });
    await auditLogsRepository.recordEvent({
      actorUserId: ctx.user.id,
      action: "BACKUP_CREATED",
      entityType: "Backups",
      entityId: result.driveBackupFileId ?? "",
      summary: `Exported workbook backup snapshot to Google Drive (${result.driveBackupFileId}).`,
      requestId: "",
    });

    return NextResponse.json(
      {
        backupFileId: result.driveBackupFileId,
        createdAt: result.snapshot.createdAt,
        tabCount: Object.keys(result.snapshot.tabs).length,
      },
      { status: 201 }
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}
