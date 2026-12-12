import type { RolePermissionsMatrix, RoleRecord, UserRecord } from "@/schemas/user.schema";

export type ResourceName =
  | "posts"
  | "pages"
  | "categories"
  | "tags"
  | "media"
  | "users"
  | "settings";

export type ResourceAction = "view" | "create" | "edit" | "delete" | "publish";

export interface SessionTokenPayload {
  sub: string;
  email: string;
  sessionVersion: number;
  authProvider: "google" | "otp" | "external_idp";
  iat: number;
  exp: number;
}

export interface AuthenticatedUserContext {
  user: UserRecord;
  roles: RoleRecord[];
  permissions: RolePermissionsMatrix;
  isSuperAdmin: boolean;
  session: SessionTokenPayload;
}

export type AuthErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "CSRF_FAILED"
  | "RATE_LIMITED"
  | "VALIDATION_ERROR";
