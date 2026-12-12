import { z } from "zod";
import { uuidSchema } from "@/schemas/google-record.schema";

export const mediaVisibilitySchema = z.enum(["public", "private"]);

export const mediaRecordSchema = z.object({
  id: uuidSchema,
  driveFileId: z.string().min(1),
  fileName: z.string().min(1),
  originalName: z.string().min(1),
  mimeType: z.string().min(1),
  sizeBytes: z.number().int().min(0).default(0),
  width: z.number().int().min(0).default(0),
  height: z.number().int().min(0).default(0),
  altText: z.string().default(""),
  title: z.string().default(""),
  caption: z.string().default(""),
  description: z.string().default(""),
  uploadedBy: uuidSchema,
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  visibility: mediaVisibilitySchema.default("private"),
  storageFolderId: z.string().default(""),
  checksum: z.string().default(""),
  version: z.number().int().min(1).default(1),
});

export type MediaRecord = z.infer<typeof mediaRecordSchema>;

export const createMediaInputSchema = mediaRecordSchema
  .omit({ id: true, createdAt: true, updatedAt: true, version: true })
  .partial({
    sizeBytes: true,
    width: true,
    height: true,
    altText: true,
    title: true,
    caption: true,
    description: true,
    visibility: true,
    storageFolderId: true,
    checksum: true,
  });

export type CreateMediaInput = z.infer<typeof createMediaInputSchema>;
export type UpdateMediaInput = Partial<CreateMediaInput> & { expectedVersion: number };
