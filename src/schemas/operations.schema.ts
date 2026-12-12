import { z } from "zod";
import { uuidSchema } from "@/schemas/google-record.schema";

export const commentStatusSchema = z.enum(["pending", "approved", "spam", "rejected"]);

export const commentRecordSchema = z.object({
  id: uuidSchema,
  postId: uuidSchema,
  parentCommentId: z.string().default(""),
  authorUserId: z.string().default(""),
  guestName: z.string().max(120).default(""),
  guestEmail: z.string().default(""),
  body: z.string().min(1).max(5000),
  status: commentStatusSchema.default("pending"),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  version: z.number().int().min(1).default(1),
});

export type CommentRecord = z.infer<typeof commentRecordSchema>;

export const notificationRecordSchema = z.object({
  id: uuidSchema,
  recipientUserId: uuidSchema,
  type: z.string().min(1),
  title: z.string().min(1),
  message: z.string().default(""),
  targetUrl: z.string().default(""),
  isRead: z.boolean().default(false),
  createdAt: z.string().min(1),
});

export type NotificationRecord = z.infer<typeof notificationRecordSchema>;

export const redirectRecordSchema = z.object({
  id: uuidSchema,
  sourcePath: z.string().min(1),
  destinationUrl: z.string().default(""),
  statusCode: z
    .union([z.literal(301), z.literal(302), z.literal(307), z.literal(308), z.literal(410)])
    .default(301),
  isActive: z.boolean().default(true),
  updatedAt: z.string().min(1),
  version: z.number().int().min(1).default(1),
});

export type RedirectRecord = z.infer<typeof redirectRecordSchema>;

export const settingRecordSchema = z.object({
  key: z.string().min(1),
  valueJson: z.string().default("{}"),
  updatedAt: z.string().min(1),
  updatedBy: z.string().default("system"),
});

export type SettingRecord = z.infer<typeof settingRecordSchema>;

export const auditLogRecordSchema = z.object({
  id: uuidSchema,
  actorUserId: z.string().min(1),
  action: z.string().min(1),
  entityType: z.string().min(1),
  entityId: z.string().default(""),
  summary: z.string().default(""),
  createdAt: z.string().min(1),
  requestId: z.string().default(""),
});

export type AuditLogRecord = z.infer<typeof auditLogRecordSchema>;

export const integrationLogRecordSchema = z.object({
  id: uuidSchema,
  integrationName: z.string().min(1),
  action: z.string().min(1),
  status: z.enum(["success", "warning", "error"]),
  message: z.string().default(""),
  createdAt: z.string().min(1),
});

export type IntegrationLogRecord = z.infer<typeof integrationLogRecordSchema>;

export const schemaMigrationRecordSchema = z.object({
  version: z.string().min(1),
  name: z.string().min(1),
  checksum: z.string().min(1),
  appliedAt: z.string().min(1),
  notes: z.string().default(""),
});

export type SchemaMigrationRecord = z.infer<typeof schemaMigrationRecordSchema>;
