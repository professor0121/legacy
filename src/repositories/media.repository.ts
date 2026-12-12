import "server-only";
import { randomUUID } from "node:crypto";
import {
  BaseSheetRepository,
  type SheetRowObject,
} from "@/repositories/base.repository";
import { parseSheetInt } from "@/schemas/google-record.schema";
import {
  createMediaInputSchema,
  mediaRecordSchema,
  type CreateMediaInput,
  type MediaRecord,
  type UpdateMediaInput,
} from "@/schemas/media.schema";

export class MediaRepository extends BaseSheetRepository<MediaRecord> {
  constructor() {
    super("Media", { usePublicCache: false });
  }

  protected fromRowMap(row: SheetRowObject): MediaRecord {
    return mediaRecordSchema.parse({
      id: row.id,
      driveFileId: row.driveFileId,
      fileName: row.fileName,
      originalName: row.originalName,
      mimeType: row.mimeType,
      sizeBytes: parseSheetInt(row.sizeBytes, 0),
      width: parseSheetInt(row.width, 0),
      height: parseSheetInt(row.height, 0),
      altText: row.altText ?? "",
      title: row.title ?? "",
      caption: row.caption ?? "",
      description: row.description ?? "",
      uploadedBy: row.uploadedBy,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      visibility: row.visibility || "private",
      storageFolderId: row.storageFolderId ?? "",
      checksum: row.checksum ?? "",
      version: parseSheetInt(row.version, 1),
    });
  }

  protected toRowMap(record: MediaRecord): Record<string, string | number | boolean> {
    return {
      id: record.id,
      driveFileId: record.driveFileId,
      fileName: record.fileName,
      originalName: record.originalName,
      mimeType: record.mimeType,
      sizeBytes: record.sizeBytes,
      width: record.width,
      height: record.height,
      altText: record.altText,
      title: record.title,
      caption: record.caption,
      description: record.description,
      uploadedBy: record.uploadedBy,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      visibility: record.visibility,
      storageFolderId: record.storageFolderId,
      checksum: record.checksum,
      version: record.version,
    };
  }

  public async create(
    input: CreateMediaInput,
    spreadsheetId?: string
  ): Promise<MediaRecord> {
    const parsed = createMediaInputSchema.parse(input);
    const now = new Date().toISOString();
    const record = mediaRecordSchema.parse({
      ...parsed,
      id: randomUUID(),
      createdAt: now,
      updatedAt: now,
      version: 1,
    });
    return this.insertRecord(record, spreadsheetId);
  }

  public async update(
    id: string,
    input: UpdateMediaInput,
    spreadsheetId?: string
  ): Promise<MediaRecord> {
    return this.updateRecordWithOptimisticLock(
      id,
      input.expectedVersion,
      (current) =>
        mediaRecordSchema.parse({
          ...current,
          ...input,
          id: current.id,
          createdAt: current.createdAt,
          updatedAt: new Date().toISOString(),
          version: current.version + 1,
        }),
      spreadsheetId
    );
  }
}

export const mediaRepository = new MediaRepository();
