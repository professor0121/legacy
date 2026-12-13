import { z } from "zod";
import { slugSchema, uuidSchema } from "@/schemas/google-record.schema";

export const courseLevelSchema = z.enum(["beginner", "intermediate", "advanced"]);
export const courseStatusSchema = z.enum(["draft", "published"]);

export const courseLessonSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1).max(200),
  durationMinutes: z.coerce.number().int().min(1).max(600).default(10),
  summary: z.string().max(1000).default(""),
  content: z.string().max(12000).default(""),
  linkedPostSlug: z.string().trim().default(""),
  videoUrl: z.string().trim().default(""),
  isFreePreview: z.boolean().default(false),
});

export type CourseLesson = z.infer<typeof courseLessonSchema>;

export const courseModuleSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1).max(200),
  description: z.string().max(600).default(""),
  lessons: z.array(courseLessonSchema).default([]),
});

export type CourseModule = z.infer<typeof courseModuleSchema>;

export const courseRecordSchema = z.object({
  id: uuidSchema,
  title: z.string().trim().min(2).max(200),
  slug: slugSchema,
  subtitle: z.string().max(300).default(""),
  description: z.string().max(4000).default(""),
  level: courseLevelSchema.default("beginner"),
  categoryId: z.string().default(""),
  instructorId: z.string().default(""),
  featuredMediaId: z.string().default(""),
  status: courseStatusSchema.default("draft"),
  isFeatured: z.boolean().default(false),
  priceLabel: z.string().max(40).default("Free"),
  certificateIncluded: z.boolean().default(true),
  prerequisites: z.array(z.string()).default([]),
  outcomes: z.array(z.string()).default([]),
  modules: z.array(courseModuleSchema).default([]),
  seoTitle: z.string().max(160).default(""),
  seoDescription: z.string().max(320).default(""),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  version: z.number().int().min(1).default(1),
});

export type CourseRecord = z.infer<typeof courseRecordSchema>;

export const createCourseInputSchema = courseRecordSchema
  .omit({
    id: true,
    createdAt: true,
    updatedAt: true,
    version: true,
  })
  .partial({
    subtitle: true,
    description: true,
    level: true,
    categoryId: true,
    instructorId: true,
    featuredMediaId: true,
    status: true,
    isFeatured: true,
    priceLabel: true,
    certificateIncluded: true,
    prerequisites: true,
    outcomes: true,
    modules: true,
    seoTitle: true,
    seoDescription: true,
  });

export type CreateCourseInput = z.infer<typeof createCourseInputSchema>;

export const updateCourseInputSchema = createCourseInputSchema.partial().extend({
  expectedVersion: z.number().int().min(1).optional(),
});

export type UpdateCourseInput = z.infer<typeof updateCourseInputSchema>;

export const courseEnrollmentSchema = z.object({
  courseId: uuidSchema,
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email(),
  goal: z.string().trim().max(500).default(""),
});
