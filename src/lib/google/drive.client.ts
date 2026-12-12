import "server-only";
import { google, type drive_v3 } from "googleapis";
import { checkGoogleWorkspaceConfig, getServerEnv } from "@/config/env";
import { getGoogleAuthClient } from "@/lib/google/auth";
import { withGoogleRetry } from "@/lib/google/retry";
import type { GoogleServiceProbeResult } from "@/types/google-workspace";

export function getDriveClient(): drive_v3.Drive {
  const auth = getGoogleAuthClient();
  return google.drive({ version: "v3", auth });
}

function retryOptions(operationName: string) {
  const env = getServerEnv();
  return {
    operationName,
    maxRetries: env.GOOGLE_API_MAX_RETRIES,
    baseDelayMs: env.GOOGLE_API_RETRY_BASE_MS,
  };
}

export async function getDriveFileMetadata(
  fileId: string,
  fields = "id,name,mimeType,size,parents,trashed,webViewLink"
): Promise<drive_v3.Schema$File> {
  const drive = getDriveClient();
  const response = await withGoogleRetry(
    () =>
      drive.files.get({
        fileId,
        fields,
        supportsAllDrives: true,
      }),
    retryOptions("drive.getFileMetadata")
  );
  return response.data;
}

export interface ListFolderOptions {
  mimeType?: string;
  pageSize?: number;
}

function escapeDriveQueryValue(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

export async function listFilesInFolder(
  folderId: string,
  options: ListFolderOptions = {}
): Promise<drive_v3.Schema$File[]> {
  const drive = getDriveClient();
  const clauses = [`'${escapeDriveQueryValue(folderId)}' in parents`, "trashed = false"];

  if (options.mimeType) {
    clauses.push(`mimeType = '${escapeDriveQueryValue(options.mimeType)}'`);
  }

  const response = await withGoogleRetry(
    () =>
      drive.files.list({
        q: clauses.join(" and "),
        pageSize: options.pageSize ?? 50,
        fields: "files(id,name,mimeType,size,createdTime,modifiedTime,parents)",
        supportsAllDrives: true,
        includeItemsFromAllDrives: true,
      }),
    retryOptions("drive.listFilesInFolder")
  );

  return response.data.files ?? [];
}

export async function ensureDriveFolder(name: string, parentFolderId: string): Promise<string> {
  const drive = getDriveClient();
  const escapedName = escapeDriveQueryValue(name);
  const escapedParent = escapeDriveQueryValue(parentFolderId);

  const existing = await withGoogleRetry(
    () =>
      drive.files.list({
        q: `name = '${escapedName}' and '${escapedParent}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
        fields: "files(id,name)",
        pageSize: 1,
        supportsAllDrives: true,
        includeItemsFromAllDrives: true,
      }),
    retryOptions("drive.findFolder")
  );

  const existingId = existing.data.files?.[0]?.id;
  if (existingId) {
    return existingId;
  }

  const created = await withGoogleRetry(
    () =>
      drive.files.create({
        requestBody: {
          name,
          mimeType: "application/vnd.google-apps.folder",
          parents: [parentFolderId],
        },
        fields: "id",
        supportsAllDrives: true,
      }),
    retryOptions("drive.createFolder")
  );

  if (!created.data.id) {
    throw new Error(`Failed to create Google Drive folder "${name}".`);
  }

  return created.data.id;
}

export async function findOrCreateRootFolder(name: string): Promise<string> {
  const drive = getDriveClient();
  const escapedName = escapeDriveQueryValue(name);

  const existing = await withGoogleRetry(
    () =>
      drive.files.list({
        q: `name = '${escapedName}' and 'root' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
        fields: "files(id,name)",
        pageSize: 1,
        supportsAllDrives: true,
        includeItemsFromAllDrives: true,
      }),
    retryOptions("drive.findRootFolder")
  );

  const existingId = existing.data.files?.[0]?.id;
  if (existingId) {
    return existingId;
  }

  const created = await withGoogleRetry(
    () =>
      drive.files.create({
        requestBody: {
          name,
          mimeType: "application/vnd.google-apps.folder",
        },
        fields: "id",
        supportsAllDrives: true,
      }),
    retryOptions("drive.createRootFolder")
  );

  if (!created.data.id) {
    throw new Error(`Failed to create root Google Drive folder "${name}".`);
  }

  return created.data.id;
}

export async function moveFileToFolder(fileId: string, targetFolderId: string): Promise<void> {
  const drive = getDriveClient();
  const current = await getDriveFileMetadata(fileId, "id,parents");
  const previousParents = (current.parents ?? []).join(",");

  await withGoogleRetry(
    () =>
      drive.files.update({
        fileId,
        addParents: targetFolderId,
        removeParents: previousParents || undefined,
        fields: "id,parents",
        supportsAllDrives: true,
      }),
    retryOptions("drive.moveFileToFolder")
  );
}

export async function trashDriveFile(fileId: string): Promise<void> {
  const drive = getDriveClient();
  await withGoogleRetry(
    () =>
      drive.files.update({
        fileId,
        requestBody: { trashed: true },
        fields: "id,trashed",
        supportsAllDrives: true,
      }),
    retryOptions("drive.trashFile")
  );
}

export async function uploadJsonToDrive(
  folderId: string,
  fileName: string,
  content: string
): Promise<string> {
  const drive = getDriveClient();
  const created = await withGoogleRetry(
    () =>
      drive.files.create({
        requestBody: {
          name: fileName,
          parents: [folderId],
          mimeType: "application/json",
        },
        media: {
          mimeType: "application/json",
          body: content,
        },
        fields: "id",
        supportsAllDrives: true,
      }),
    retryOptions("drive.uploadJson")
  );

  if (!created.data.id) {
    throw new Error(`Failed to upload "${fileName}" to Google Drive.`);
  }
  return created.data.id;
}

export async function listDriveRevisions(
  fileId: string
): Promise<drive_v3.Schema$Revision[]> {
  const drive = getDriveClient();
  const response = await withGoogleRetry(
    () =>
      drive.revisions.list({
        fileId,
        fields: "revisions(id,modifiedTime,keepForever,lastModifyingUser(displayName,emailAddress))",
        pageSize: 50,
      }),
    retryOptions("drive.listRevisions")
  );
  return response.data.revisions ?? [];
}

export async function listFilesByNamePrefix(
  folderId: string,
  namePrefix: string,
  pageSize = 30
): Promise<drive_v3.Schema$File[]> {
  const drive = getDriveClient();
  const escapedFolder = escapeDriveQueryValue(folderId);
  const escapedPrefix = escapeDriveQueryValue(namePrefix);

  const response = await withGoogleRetry(
    () =>
      drive.files.list({
        q: `'${escapedFolder}' in parents and name contains '${escapedPrefix}' and trashed = false`,
        orderBy: "createdTime desc",
        pageSize,
        fields: "files(id,name,createdTime,modifiedTime)",
        supportsAllDrives: true,
        includeItemsFromAllDrives: true,
      }),
    retryOptions("drive.listByPrefix")
  );

  return response.data.files ?? [];
}

export async function readDriveFileText(fileId: string): Promise<string> {
  const drive = getDriveClient();
  const response = await withGoogleRetry(
    () =>
      drive.files.get(
        {
          fileId,
          alt: "media",
          supportsAllDrives: true,
        },
        { responseType: "text" }
      ),
    retryOptions("drive.readFileText")
  );

  if (typeof response.data === "string") {
    return response.data;
  }
  return JSON.stringify(response.data);
}

export async function probeDriveConnection(): Promise<GoogleServiceProbeResult> {
  const start = Date.now();
  const config = checkGoogleWorkspaceConfig();
  const env = getServerEnv();

  if (
    !env.GOOGLE_DRIVE_ROOT_FOLDER_ID ||
    config.missingKeys.some((k) => k !== "GOOGLE_SPREADSHEET_ID")
  ) {
    return {
      service: "drive",
      status: "unconfigured",
      latencyMs: Date.now() - start,
      message: "Google Drive credentials or GOOGLE_DRIVE_ROOT_FOLDER_ID not configured.",
    };
  }

  try {
    const folder = await getDriveFileMetadata(
      env.GOOGLE_DRIVE_ROOT_FOLDER_ID,
      "id,name,mimeType,trashed"
    );

    if (folder.mimeType !== "application/vnd.google-apps.folder") {
      return {
        service: "drive",
        status: "error",
        latencyMs: Date.now() - start,
        message: "GOOGLE_DRIVE_ROOT_FOLDER_ID does not point to a Google Drive folder.",
      };
    }

    if (folder.trashed) {
      return {
        service: "drive",
        status: "degraded",
        latencyMs: Date.now() - start,
        message: "Configured Google Drive root folder is currently in Trash.",
      };
    }

    const children = await listFilesInFolder(env.GOOGLE_DRIVE_ROOT_FOLDER_ID, { pageSize: 20 });

    return {
      service: "drive",
      status: "healthy",
      latencyMs: Date.now() - start,
      message: `Connected to Drive folder "${folder.name ?? "Root"}".`,
      details: {
        folderName: folder.name ?? "Root",
        childCountSample: children.length,
      },
    };
  } catch (error) {
    return {
      service: "drive",
      status: "error",
      latencyMs: Date.now() - start,
      message: error instanceof Error ? error.message : "Failed to connect to Google Drive API.",
    };
  }
}
