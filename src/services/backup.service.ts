import "server-only";
import { getServerEnv } from "@/config/env";
import { uploadJsonToDrive } from "@/lib/google/drive.client";
import { getSchemaVersion } from "@/lib/google/schema";
import { batchReadSheetRanges } from "@/lib/google/sheets.client";
import { REQUIRED_SHEET_TABS, type RequiredSheetTab } from "@/lib/google/workspace.config";
import { siteSettingsRepository } from "@/repositories/settings.repository";

export interface WorkspaceBackupSnapshot {
  backupVersion: "1.0.0";
  schemaVersion: string;
  createdAt: string;
  spreadsheetId: string;
  tabs: Record<RequiredSheetTab, string[][]>;
}

export async function createWorkspaceBackupSnapshot(options: {
  spreadsheetId?: string;
  uploadToDrive?: boolean;
} = {}): Promise<{
  snapshot: WorkspaceBackupSnapshot;
  driveBackupFileId?: string;
}> {
  const env = getServerEnv();
  const spreadsheetId = options.spreadsheetId ?? env.GOOGLE_SPREADSHEET_ID;
  if (!spreadsheetId) {
    throw new Error("GOOGLE_SPREADSHEET_ID is required to create a backup snapshot.");
  }

  const ranges = REQUIRED_SHEET_TABS.map((tab) => `'${tab}'!A1:ZZ`);
  const rangeMap = await batchReadSheetRanges(ranges, spreadsheetId);

  const tabs = {} as Record<RequiredSheetTab, string[][]>;
  for (const tab of REQUIRED_SHEET_TABS) {
    let rows: string[][] = [];
    for (const [key, value] of rangeMap.entries()) {
      if (key.startsWith(`'${tab}'!`) || key.startsWith(`${tab}!`)) {
        rows = value;
        break;
      }
    }
    tabs[tab] = rows;
  }

  const snapshot: WorkspaceBackupSnapshot = {
    backupVersion: "1.0.0",
    schemaVersion: getSchemaVersion(),
    createdAt: new Date().toISOString(),
    spreadsheetId,
    tabs,
  };

  let driveBackupFileId: string | undefined;
  if (options.uploadToDrive) {
    const folders = await siteSettingsRepository.getJson<{ backups?: string }>("drive_folders", {
      bypassCache: true,
      spreadsheetId,
    });
    if (!folders?.backups) {
      throw new Error("Backups Drive folder ID not found in SiteSettings.drive_folders.");
    }
    const timestamp = snapshot.createdAt.replace(/[:.]/g, "-");
    driveBackupFileId = await uploadJsonToDrive(
      folders.backups,
      `workspacepress-backup-${timestamp}.json`,
      JSON.stringify(snapshot, null, 2)
    );
  }

  return { snapshot, driveBackupFileId };
}
