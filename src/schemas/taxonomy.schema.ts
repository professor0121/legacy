import { z } from "zod";
import {
  slugSchema,
  taxonomyStatusSchema,
  uuidSchema,
} from "@/schemas/google-record.schema";

export const categoryRecordSchema = z.object({
  id: uuidSchema,
  name: z.string().min(1).max(150),
  slug: slugSchema,
  description: z.string().max(1000).default(""),
  parentCategoryId: z.string().default(""),
  mediaId: z.string().default(""),
  seoTitle: z.string().default(""),
  seoDescription: z.string().default(""),
  status: taxonomyStatusSchema.default("active"),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  version: z.number().int().min(1).default(1),
});

export type CategoryRecord = z.infer<typeof categoryRecordSchema>;

export const createCategoryInputSchema = categoryRecordSchema
  .omit({ id: true, createdAt: true, updatedAt: true, version: true })
  .partial({
    description: true,
    parentCategoryId: true,
    mediaId: true,
    seoTitle: true,
    seoDescription: true,
    status: true,
  });

export type CreateCategoryInput = z.infer<typeof createCategoryInputSchema>;
export type UpdateCategoryInput = Partial<CreateCategoryInput> & { expectedVersion: number };

export const tagRecordSchema = z.object({
  id: uuidSchema,
  name: z.string().min(1).max(150),
  slug: slugSchema,
  description: z.string().max(1000).default(""),
  seoTitle: z.string().default(""),
  seoDescription: z.string().default(""),
  status: taxonomyStatusSchema.default("active"),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  version: z.number().int().min(1).default(1),
});

export type TagRecord = z.infer<typeof tagRecordSchema>;

export const createTagInputSchema = tagRecordSchema
  .omit({ id: true, createdAt: true, updatedAt: true, version: true })
  .partial({
    description: true,
    seoTitle: true,
    seoDescription: true,
    status: true,
  });

export type CreateTagInput = z.infer<typeof createTagInputSchema>;
export type UpdateTagInput = Partial<CreateTagInput> & { expectedVersion: number };

export const postCategoryJoinSchema = z.object({
  id: uuidSchema,
  postId: uuidSchema,
  categoryId: uuidSchema,
  createdAt: z.string().min(1),
});

export const postTagJoinSchema = z.object({
  id: uuidSchema,
  postId: uuidSchema,
  tagId: uuidSchema,
  createdAt: z.string().min(1),
});
