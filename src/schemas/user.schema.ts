import { z } from "zod";
import { uuidSchema } from "@/schemas/google-record.schema";

export const userStatusSchema = z.enum(["active", "invited", "suspended"]);

export const userRecordSchema = z.object({
  id: uuidSchema,
  email: z.string().trim().toLowerCase().email(),
  displayName: z.string().min(1).max(150),
  avatarDriveFileId: z.string().default(""),
  bio: z.string().max(1000).default(""),
  roleIds: z.array(uuidSchema).default([]),
  status: userStatusSchema.default("active"),
  authProvider: z.enum(["google", "external_idp"]).default("google"),
  sessionVersion: z.number().int().min(1).default(1),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  version: z.number().int().min(1).default(1),
});

export type UserRecord = z.infer<typeof userRecordSchema>;

export const createUserInputSchema = userRecordSchema
  .omit({ id: true, createdAt: true, updatedAt: true, version: true })
  .partial({
    avatarDriveFileId: true,
    bio: true,
    roleIds: true,
    status: true,
    authProvider: true,
    sessionVersion: true,
  });

export type CreateUserInput = z.infer<typeof createUserInputSchema>;
export type UpdateUserInput = Partial<CreateUserInput> & { expectedVersion: number };

export const resourcePermissionsSchema = z.object({
  view: z.boolean().default(false),
  create: z.boolean().default(false),
  edit: z.boolean().default(false),
  editOwnOnly: z.boolean().default(false),
  delete: z.boolean().default(false),
  publish: z.boolean().default(false),
});

export const rolePermissionsMatrixSchema = z.object({
  posts: resourcePermissionsSchema,
  pages: resourcePermissionsSchema,
  categories: resourcePermissionsSchema,
  tags: resourcePermissionsSchema,
  media: resourcePermissionsSchema,
  users: resourcePermissionsSchema,
  settings: resourcePermissionsSchema,
  adminDashboardAccess: z.boolean().default(false),
});

export type RolePermissionsMatrix = z.infer<typeof rolePermissionsMatrixSchema>;

export const roleRecordSchema = z.object({
  id: uuidSchema,
  name: z.string().min(1).max(100),
  permissions: rolePermissionsMatrixSchema,
  description: z.string().max(500).default(""),
  isSystemRole: z.boolean().default(false),
  updatedAt: z.string().min(1),
  version: z.number().int().min(1).default(1),
});

export type RoleRecord = z.infer<typeof roleRecordSchema>;
