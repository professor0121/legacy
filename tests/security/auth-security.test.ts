import { beforeEach, describe, expect, it, vi } from "vitest";
import { authRateLimiter } from "@/lib/security/rate-limit";
import { EMPTY_PERMISSIONS_MATRIX } from "@/lib/auth/rbac";
import type { RoleRecord, UserRecord } from "@/schemas/user.schema";

const mockCookies = new Map<string, string>();

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = mockCookies.get(name);
      return value !== undefined ? { name, value } : undefined;
    },
    set: (name: string, value: string, options?: { maxAge?: number }) => {
      if (options?.maxAge === 0 || value === "") {
        mockCookies.delete(name);
      } else {
        mockCookies.set(name, value);
      }
    },
    delete: (name: string) => {
      mockCookies.delete(name);
    },
  }),
}));

const sampleUsers = new Map<string, UserRecord>();
const sampleRoles = new Map<string, RoleRecord>();

vi.mock("@/repositories/users.repository", () => ({
  usersRepository: {
    listAll: async () => Array.from(sampleUsers.values()),
    findByKey: async (id: string) => sampleUsers.get(id) ?? null,
    findByEmail: async (email: string) =>
      Array.from(sampleUsers.values()).find((u) => u.email === email) ?? null,
    create: async (input: Partial<UserRecord>) => {
      const created: UserRecord = {
        id: "550e8400-e29b-41d4-a716-446655440099",
        email: input.email ?? "new@example.com",
        displayName: input.displayName ?? "New User",
        avatarDriveFileId: "",
        bio: "",
        roleIds: input.roleIds ?? [],
        status: input.status ?? "active",
        authProvider: "google",
        sessionVersion: 1,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        version: 1,
      };
      sampleUsers.set(created.id, created);
      return created;
    },
    update: async (id: string, input: Partial<UserRecord>) => {
      const current = sampleUsers.get(id)!;
      const next = { ...current, ...input, version: current.version + 1 };
      sampleUsers.set(id, next);
      return next;
    },
    deleteByKey: async (id: string) => {
      sampleUsers.delete(id);
    },
  },
}));

vi.mock("@/repositories/roles.repository", () => ({
  rolesRepository: {
    listAll: async () => Array.from(sampleRoles.values()),
    findByKey: async (id: string) => sampleRoles.get(id) ?? null,
    findByName: async (name: string) =>
      Array.from(sampleRoles.values()).find((r) => r.name.toLowerCase() === name.toLowerCase()) ??
      null,
  },
}));

vi.mock("@/repositories/audit-logs.repository", () => ({
  auditLogsRepository: {
    recordEvent: async () => ({}),
  },
}));

import { GET as getUsers, POST as postUsers } from "@/app/api/admin/users/route";
import { PATCH as patchRole } from "@/app/api/admin/roles/[id]/route";
import { POST as postMigrate } from "@/app/api/admin/schema/migrate/route";
import { POST as postOtpRequest } from "@/app/api/auth/otp/request/route";
import { GET as getSession } from "@/app/api/auth/session/route";
import { createSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth/session";

const SUPER_ADMIN_ROLE_ID = "550e8400-e29b-41d4-a716-446655440011";
const AUTHOR_ROLE_ID = "550e8400-e29b-41d4-a716-446655440012";
const ADMIN_ROLE_ID = "550e8400-e29b-41d4-a716-446655440013";

const AUTHOR_USER_ID = "550e8400-e29b-41d4-a716-446655440021";
const ADMIN_USER_ID = "550e8400-e29b-41d4-a716-446655440022";

describe("Authentication and RBAC security boundaries", () => {
  beforeEach(() => {
    process.env.SESSION_SECRET = "s".repeat(64);
    process.env.GOOGLE_OAUTH_CLIENT_SECRET = "super-secret-oauth-value";
    process.env.GOOGLE_WORKSPACE_REFRESH_TOKEN = "super-secret-refresh-token";
    mockCookies.clear();
    sampleUsers.clear();
    sampleRoles.clear();
    authRateLimiter.reset();

    const superPerms = structuredClone(EMPTY_PERMISSIONS_MATRIX);
    superPerms.adminDashboardAccess = true;
    superPerms.users = {
      view: true,
      create: true,
      edit: true,
      editOwnOnly: false,
      delete: true,
      publish: false,
    };
    superPerms.settings = {
      view: true,
      create: true,
      edit: true,
      editOwnOnly: false,
      delete: true,
      publish: false,
    };

    const adminPerms = structuredClone(superPerms);

    const authorPerms = structuredClone(EMPTY_PERMISSIONS_MATRIX);
    authorPerms.adminDashboardAccess = true;
    authorPerms.posts = {
      view: true,
      create: true,
      edit: true,
      editOwnOnly: true,
      delete: true,
      publish: true,
    };

    sampleRoles.set(SUPER_ADMIN_ROLE_ID, {
      id: SUPER_ADMIN_ROLE_ID,
      name: "Super Admin",
      description: "Full access",
      isSystemRole: true,
      permissions: superPerms,
      updatedAt: "2026-01-01T00:00:00.000Z",
      version: 1,
    });
    sampleRoles.set(ADMIN_ROLE_ID, {
      id: ADMIN_ROLE_ID,
      name: "Administrator",
      description: "Admin access",
      isSystemRole: true,
      permissions: adminPerms,
      updatedAt: "2026-01-01T00:00:00.000Z",
      version: 1,
    });
    sampleRoles.set(AUTHOR_ROLE_ID, {
      id: AUTHOR_ROLE_ID,
      name: "Author",
      description: "Author access",
      isSystemRole: true,
      permissions: authorPerms,
      updatedAt: "2026-01-01T00:00:00.000Z",
      version: 1,
    });

    sampleUsers.set(AUTHOR_USER_ID, {
      id: AUTHOR_USER_ID,
      email: "author@example.com",
      displayName: "Author",
      avatarDriveFileId: "",
      bio: "",
      roleIds: [AUTHOR_ROLE_ID],
      status: "active",
      authProvider: "google",
      sessionVersion: 1,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      version: 1,
    });

    sampleUsers.set(ADMIN_USER_ID, {
      id: ADMIN_USER_ID,
      email: "admin@example.com",
      displayName: "Administrator",
      avatarDriveFileId: "",
      bio: "",
      roleIds: [ADMIN_ROLE_ID],
      status: "active",
      authProvider: "google",
      sessionVersion: 2,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      version: 1,
    });
  });

  it("blocks unauthenticated requests to protected admin routes with 401", async () => {
    const res1 = await getUsers();
    expect(res1.status).toBe(401);

    const res2 = await postMigrate(
      new Request("http://localhost:3000/api/admin/schema/migrate", {
        method: "POST",
        headers: { origin: "http://localhost:3000" },
      })
    );
    expect(res2.status).toBe(401);
  });

  it("blocks privilege escalation by Author and non-Super-Admin Administrator", async () => {
    // Author attempting to list users or migrate schema -> 403
    mockCookies.set(
      SESSION_COOKIE_NAME,
      createSessionToken({
        userId: AUTHOR_USER_ID,
        email: "author@example.com",
        sessionVersion: 1,
        authProvider: "google",
      })
    );

    const authorUsersRes = await getUsers();
    expect(authorUsersRes.status).toBe(403);

    // Non-Super-Admin Administrator attempting to assign Super Admin role -> 403
    mockCookies.set(
      SESSION_COOKIE_NAME,
      createSessionToken({
        userId: ADMIN_USER_ID,
        email: "admin@example.com",
        sessionVersion: 2,
        authProvider: "google",
      })
    );

    const escalateUserRes = await postUsers(
      new Request("http://localhost:3000/api/admin/users", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
        },
        body: JSON.stringify({
          email: "attacker@example.com",
          displayName: "Attacker",
          roleIds: [SUPER_ADMIN_ROLE_ID],
        }),
      })
    );
    expect(escalateUserRes.status).toBe(403);

    // Non-Super-Admin attempting to modify Super Admin role -> 403
    const editSuperRoleRes = await patchRole(
      new Request(`http://localhost:3000/api/admin/roles/${SUPER_ADMIN_ROLE_ID}`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
        },
        body: JSON.stringify({ description: "hijack", expectedVersion: 1 }),
      }),
      { params: Promise.resolve({ id: SUPER_ADMIN_ROLE_ID }) }
    );
    expect(editSuperRoleRes.status).toBe(403);
  });

  it("rejects stale session tokens after sessionVersion rotation (logout-all)", async () => {
    mockCookies.set(
      SESSION_COOKIE_NAME,
      createSessionToken({
        userId: ADMIN_USER_ID,
        email: "admin@example.com",
        sessionVersion: 1, // Stale (user is at sessionVersion 2)
        authProvider: "google",
      })
    );

    const sessionRes = await getSession();
    const sessionJson = (await sessionRes.json()) as { authenticated: boolean };
    expect(sessionJson.authenticated).toBe(false);

    const usersRes = await getUsers();
    expect(usersRes.status).toBe(401);
  });

  it("rejects cross-origin CSRF requests and rate limits OTP spam without leaking secrets", async () => {
    const csrfRes = await postOtpRequest(
      new Request("http://localhost:3000/api/auth/otp/request", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://evil-attacker.example",
        },
        body: JSON.stringify({ email: "admin@example.com", purpose: "login" }),
      })
    );
    expect(csrfRes.status).toBe(403);

    for (let i = 0; i < 5; i++) {
      const okRes = await postOtpRequest(
        new Request("http://localhost:3000/api/auth/otp/request", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "http://localhost:3000",
          },
          body: JSON.stringify({ email: "unknown@example.com", purpose: "login" }),
        })
      );
      expect(okRes.status).toBe(200);
      const bodyText = await okRes.text();
      expect(bodyText).not.toContain("super-secret-oauth-value");
      expect(bodyText).not.toContain("super-secret-refresh-token");
    }

    const limitedRes = await postOtpRequest(
      new Request("http://localhost:3000/api/auth/otp/request", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
        },
        body: JSON.stringify({ email: "unknown@example.com", purpose: "login" }),
      })
    );
    expect(limitedRes.status).toBe(429);

    // Ensure session & users responses never leak server secrets
    mockCookies.set(
      SESSION_COOKIE_NAME,
      createSessionToken({
        userId: ADMIN_USER_ID,
        email: "admin@example.com",
        sessionVersion: 2,
        authProvider: "google",
      })
    );

    const usersBody = await (await getUsers()).text();
    expect(usersBody).not.toContain("super-secret-oauth-value");
    expect(usersBody).not.toContain("super-secret-refresh-token");
    expect(usersBody).not.toContain("s".repeat(64));
  });
});
