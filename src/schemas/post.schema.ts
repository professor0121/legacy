import { z } from "zod";
import {
  contentStatusSchema,
  slugSchema,
  uuidSchema,
  visibilitySchema,
} from "@/schemas/google-record.schema";

export const postRecordSchema = z.object({
  id: uuidSchema,
  title: z.string().min(1).max(300),
  slug: slugSchema,
  excerpt: z.string().max(1000).default(""),
  contentDocId: z.string().min(1),
  featuredMediaId: z.string().default(""),
  galleryMediaIds: z.array(z.string()).default([]),
  categoryIds: z.array(z.string()).default([]),
  tagIds: z.array(z.string()).default([]),
  authorId: uuidSchema,
  status: contentStatusSchema.default("draft"),
  visibility: visibilitySchema.default("public"),
  publishedAt: z.string().default(""),
  scheduledAt: z.string().default(""),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  readingTime: z.number().int().min(1).default(1),
  allowComments: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  canonicalUrl: z.string().default(""),
  seoTitle: z.string().default(""),
  seoDescription: z.string().default(""),
  seoKeywords: z.string().default(""),
  ogMediaId: z.string().default(""),
  robotsIndex: z.boolean().default(true),
  robotsFollow: z.boolean().default(true),
  structuredDataJson: z.string().default(""),
  version: z.number().int().min(1).default(1),
});

export type PostRecord = z.infer<typeof postRecordSchema>;

export const createPostInputSchema = postRecordSchema
  .omit({
    id: true,
    createdAt: true,
    updatedAt: true,
    version: true,
  })
  .partial({
    excerpt: true,
    featuredMediaId: true,
    galleryMediaIds: true,
    categoryIds: true,
    tagIds: true,
    status: true,
    visibility: true,
    publishedAt: true,
    scheduledAt: true,
    readingTime: true,
    allowComments: true,
    isFeatured: true,
    canonicalUrl: true,
    seoTitle: true,
    seoDescription: true,
    seoKeywords: true,
    ogMediaId: true,
    robotsIndex: true,
    robotsFollow: true,
    structuredDataJson: true,
  });

export type CreatePostInput = z.infer<typeof createPostInputSchema>;
export type UpdatePostInput = Partial<CreatePostInput> & { expectedVersion: number };
