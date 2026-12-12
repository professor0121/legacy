import "server-only";
import { Readable } from "node:stream";
import { getServerEnv } from "@/config/env";
import { getDriveClient, trashDriveFile } from "@/lib/google/drive.client";
import { withGoogleRetry } from "@/lib/google/retry";
import type { MediaProvider, MediaUploadResult } from "@/lib/media/media-provider";

function retryOptions(operationName: string) {
  const env = getServerEnv();
  return {
    operationName,
    maxRetries: env.GOOGLE_API_MAX_RETRIES,
    baseDelayMs: env.GOOGLE_API_RETRY_BASE_MS,
  };
}

export class GoogleDriveMediaProvider implements MediaProvider {
  public readonly providerName = "google_drive";

  public async uploadFile(input: {
    buffer: Buffer;
    fileName: string;
    mimeType: string;
    folderId: string;
    visibility: "public" | "private";
  }): Promise<MediaUploadResult> {
    const drive = getDriveClient();

    const created = await withGoogleRetry(
      () =>
        drive.files.create({
          requestBody: {
            name: input.fileName,
            parents: [input.folderId],
            mimeType: input.mimeType,
          },
          media: {
            mimeType: input.mimeType,
            body: Readable.from(input.buffer),
          },
          fields: "id,parents",
          supportsAllDrives: true,
        }),
      retryOptions("drive.media.upload")
    );

    const fileId = created.data.id;
    if (!fileId) {
      throw new Error("Google Drive did not return a file ID for uploaded media.");
    }

    if (input.visibility === "public") {
      await this.setVisibility(fileId, "public");
    }

    return {
      storageKey: fileId,
      folderId: input.folderId,
    };
  }

  public async replaceFile(input: {
    storageKey: string;
    buffer: Buffer;
    mimeType: string;
  }): Promise<void> {
    const drive = getDriveClient();

    await withGoogleRetry(
      () =>
        drive.files.update({
          fileId: input.storageKey,
          media: {
            mimeType: input.mimeType,
            body: Readable.from(input.buffer),
          },
          fields: "id,modifiedTime",
          supportsAllDrives: true,
        }),
      retryOptions("drive.media.replace")
    );
  }

  public async setVisibility(
    storageKey: string,
    visibility: "public" | "private"
  ): Promise<{ isPubliclyAccessible: boolean; externalUrl?: string }> {
    const drive = getDriveClient();

    const permsRes = await withGoogleRetry(
      () =>
        drive.permissions.list({
          fileId: storageKey,
          fields: "permissions(id,type,role)",
          supportsAllDrives: true,
        }),
      retryOptions("drive.media.listPermissions")
    );

    const permissions = permsRes.data.permissions ?? [];
    const anyonePerm = permissions.find((p) => p.type === "anyone");

    if (visibility === "public") {
      if (!anyonePerm) {
        await withGoogleRetry(
          () =>
            drive.permissions.create({
              fileId: storageKey,
              requestBody: {
                role: "reader",
                type: "anyone",
              },
              supportsAllDrives: true,
            }),
          retryOptions("drive.media.grantPublic")
        );
      }

      // Verify actual Drive sharing status after update
      const verified = await withGoogleRetry(
        () =>
          drive.permissions.list({
            fileId: storageKey,
            fields: "permissions(id,type,role)",
            supportsAllDrives: true,
          }),
        retryOptions("drive.media.verifyPublic")
      );
      const isPublic = (verified.data.permissions ?? []).some(
        (p) => p.type === "anyone" && p.role === "reader"
      );

      return {
        isPubliclyAccessible: isPublic,
        externalUrl: isPublic
          ? `https://drive.google.com/uc?id=${encodeURIComponent(storageKey)}&export=view`
          : undefined,
      };
    }

    if (anyonePerm?.id) {
      await withGoogleRetry(
        () =>
          drive.permissions.delete({
            fileId: storageKey,
            permissionId: anyonePerm.id!,
            supportsAllDrives: true,
          }),
        retryOptions("drive.media.revokePublic")
      );
    }

    return { isPubliclyAccessible: false };
  }

  public async getFileBuffer(
    storageKey: string
  ): Promise<{ buffer: Buffer; mimeType?: string }> {
    const drive = getDriveClient();

    const response = await withGoogleRetry(
      () =>
        drive.files.get(
          {
            fileId: storageKey,
            alt: "media",
            supportsAllDrives: true,
          },
          { responseType: "arraybuffer" }
        ),
      retryOptions("drive.media.download")
    );

    const buffer = Buffer.from(response.data as ArrayBuffer);
    const contentType =
      typeof response.headers?.["content-type"] === "string"
        ? response.headers["content-type"]
        : undefined;

    return { buffer, mimeType: contentType };
  }

  public async deleteFile(storageKey: string): Promise<void> {
    await trashDriveFile(storageKey);
  }
}

export const googleDriveMediaProvider = new GoogleDriveMediaProvider();
