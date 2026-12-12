import { z } from "zod";
import {
  contentStatusSchema,
  slugSchema,
  uuidSchema,
} from "@/schemas/google-record.schema";

export const pageRecordSchema = z.object({
  id: uuidSchema,
  title: z.string().min(1).max(300),
  slug: slugSchema,
  contentDocId: z.string().min(1),
  featuredMediaId: z.string().default(""),
  parentPageId: z.string().default(""),
  template: z.string().default("default"),
  menuOrder: z.number().int().min(0).default(0),
  status: contentStatusSchema.default("draft"),
  authorId: uuidSchema,
  publishedAt: z.string().default(""),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  canonicalUrl: z.string().default(""),
  seoTitle: z.string().default(""),
  seoDescription: z.string().default(""),
  ogMediaId: z.string().default(""),
  robotsIndex: z.boolean().default(true),
  robotsFollow: z.boolean().default(true),
  version: z.number().int().min(1).default(1),
});

export type PageRecord = z.infer<typeof pageRecordSchema>;

export const createPageInputSchema = pageRecordSchema
  .omit({
    id: true,
    createdAt: true,
    updatedAt: true,
    version: true,
  })
  .partial({
    featuredMediaId: true,
    parentPageId: true,
    template: true,
    menuOrder: true,
    status: true,
    publishedAt: true,
    canonicalUrl: true,
    seoTitle: true,
    seoDescription: true,
    ogMediaId: true,
    robotsIndex: true,
    robotsFollow: true,
  });

export type CreatePageInput = z.infer<typeof createPageInputSchema>;
export type UpdatePageInput = Partial<CreatePageInput> & { expectedVersion: number };
