import "server-only";
import type { BlogContentDocument } from "@/lib/google/docs-serializer";
import {
  listDriveRevisions,
  listFilesByNamePrefix,
  readDriveFileText,
  uploadJsonToDrive,
} from "@/lib/google/drive.client";
import { siteSettingsRepository } from "@/repositories/settings.repository";

export interface ContentRevisionSnapshot {
  snapshotId: string;
  entityType: "post" | "page";
  entityId: string;
  version: number;
  title: string;
  savedBy: string;
  savedAt: string;
  content: BlogContentDocument;
}

export interface RevisionHistorySummary {
  googleDocRevisions: Array<{
    id: string;
    modifiedTime: string;
    authorName: string;
  }>;
  snapshots: Array<{
    fileId: string;
    fileName: string;
    createdTime: string;
  }>;
}

export async function saveContentSnapshot(input: {
  entityType: "post" | "page";
  entityId: string;
  version: number;
  title: string;
  savedBy: string;
  content: BlogContentDocument;
}): Promise<string | null> {
  const folders = await siteSettingsRepository.getJson<{ backups?: string }>("drive_folders");
  if (!folders?.backups) {
    return null;
  }

  const savedAt = new Date().toISOString();
  const safeTs = savedAt.replace(/[:.]/g, "-");
  const fileName = `rev_${input.entityType}_${input.entityId}_v${input.version}_${safeTs}.json`;

  const payload: ContentRevisionSnapshot = {
    snapshotId: fileName,
    entityType: input.entityType,
    entityId: input.entityId,
    version: input.version,
    title: input.title,
    savedBy: input.savedBy,
    savedAt,
    content: input.content,
  };

  return uploadJsonToDrive(folders.backups, fileName, JSON.stringify(payload));
}

export async function getContentRevisionHistory(options: {
  entityType: "post" | "page";
  entityId: string;
  contentDocId: string;
}): Promise<RevisionHistorySummary> {
  const folders = await siteSettingsRepository.getJson<{ backups?: string }>("drive_folders");

  const [docRevs, snapshotFiles] = await Promise.all([
    listDriveRevisions(options.contentDocId).catch(() => []),
    folders?.backups
      ? listFilesByNamePrefix(
          folders.backups,
          `rev_${options.entityType}_${options.entityId}_`,
          25
        ).catch(() => [])
      : Promise.resolve([]),
  ]);

  return {
    googleDocRevisions: docRevs.map((rev) => ({
      id: rev.id ?? "",
      modifiedTime: rev.modifiedTime ?? "",
      authorName:
        rev.lastModifyingUser?.displayName ||
        rev.lastModifyingUser?.emailAddress ||
        "Workspace User",
    })),
    snapshots: snapshotFiles
      .filter((f) => Boolean(f.id && f.name))
      .map((f) => ({
        fileId: f.id!,
        fileName: f.name!,
        createdTime: f.createdTime ?? f.modifiedTime ?? "",
      })),
  };
}

export async function loadContentSnapshot(fileId: string): Promise<ContentRevisionSnapshot> {
  const raw = await readDriveFileText(fileId);
  return JSON.parse(raw) as ContentRevisionSnapshot;
}
