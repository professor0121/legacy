import { describe, expect, it } from "vitest";
import {
  canAccessAdminDashboard,
  EMPTY_PERMISSIONS_MATRIX,
  hasPermission,
  mergeRolePermissions,
} from "@/lib/auth/rbac";
import type { RoleRecord, UserRecord } from "@/schemas/user.schema";
import type { AuthenticatedUserContext } from "@/types/auth";

const baseUser: UserRecord = {
  id: "550e8400-e29b-41d4-a716-446655440001",
  email: "author@example.com",
  displayName: "Author User",
  avatarDriveFileId: "",
  bio: "",
  roleIds: ["550e8400-e29b-41d4-a716-446655440010"],
  status: "active",
  authProvider: "google",
  sessionVersion: 1,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  version: 1,
};

function makeRole(name: string, overrides: Partial<RoleRecord["permissions"]>): RoleRecord {
  const perms = structuredClone(EMPTY_PERMISSIONS_MATRIX);
  return {
    id: "550e8400-e29b-41d4-a716-446655440010",
    name,
    description: name,
    isSystemRole: true,
    updatedAt: "2026-01-01T00:00:00.000Z",
    version: 1,
    permissions: {
      ...perms,
      ...overrides,
    },
  };
}

describe("RBAC permission matrix evaluator", () => {
  it("enforces ownership-only edits and deletes for Authors", () => {
    const authorRole = makeRole("Author", {
      adminDashboardAccess: true,
      posts: {
        view: true,
        create: true,
        edit: true,
        editOwnOnly: true,
        delete: true,
        publish: true,
      },
    });

    const ctx: AuthenticatedUserContext = {
      user: baseUser,
      roles: [authorRole],
      permissions: mergeRolePermissions([authorRole]),
      isSuperAdmin: false,
      session: {
        sub: baseUser.id,
        email: baseUser.email,
        sessionVersion: 1,
        authProvider: "google",
        iat: 1,
        exp: 9999999999,
      },
    };

    expect(canAccessAdminDashboard(ctx)).toBe(true);
    expect(hasPermission(ctx, "posts", "edit", baseUser.id)).toBe(true);
    expect(hasPermission(ctx, "posts", "edit", "other-user-id")).toBe(false);
    expect(hasPermission(ctx, "posts", "delete", "other-user-id")).toBe(false);
    expect(hasPermission(ctx, "users", "view")).toBe(false);
  });

  it("merges multiple roles without losing broader edit grants", () => {
    const authorRole = makeRole("Author", {
      posts: {
        view: true,
        create: true,
        edit: true,
        editOwnOnly: true,
        delete: false,
        publish: false,
      },
    });
    const editorRole = makeRole("Editor", {
      adminDashboardAccess: true,
      posts: {
        view: true,
        create: true,
        edit: true,
        editOwnOnly: false,
        delete: true,
        publish: true,
      },
    });

    const merged = mergeRolePermissions([authorRole, editorRole]);
    expect(merged.posts.edit).toBe(true);
    expect(merged.posts.editOwnOnly).toBe(false);
    expect(merged.posts.publish).toBe(true);
    expect(merged.adminDashboardAccess).toBe(true);
  });
});
