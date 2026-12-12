import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getAllowedAdminEmails } from "@/config/env";
import { canAccessAdminDashboard, hasPermission, mergeRolePermissions } from "@/lib/auth/rbac";
import {
  clearSessionCookie,
  createSessionToken,
  readSessionFromCookies,
  setSessionCookie,
} from "@/lib/auth/session";
import { CsrfValidationError } from "@/lib/security/csrf";
import { auditLogsRepository } from "@/repositories/audit-logs.repository";
import { rolesRepository } from "@/repositories/roles.repository";
import { usersRepository } from "@/repositories/users.repository";
import type { UserRecord } from "@/schemas/user.schema";
import type {
  AuthenticatedUserContext,
  ResourceAction,
  ResourceName,
} from "@/types/auth";

export class AuthorizationError extends Error {
  readonly statusCode: 401 | 403;
  readonly code: "UNAUTHENTICATED" | "FORBIDDEN";

  constructor(statusCode: 401 | 403, message: string) {
    super(message);
    this.name = "AuthorizationError";
    this.statusCode = statusCode;
    this.code = statusCode === 401 ? "UNAUTHENTICATED" : "FORBIDDEN";
  }
}

export async function buildAuthContextForUser(
  user: UserRecord,
  session: AuthenticatedUserContext["session"]
): Promise<AuthenticatedUserContext> {
  const allRoles = await rolesRepository.listAll({ bypassCache: true });
  const assignedRoles = allRoles.filter((role) => user.roleIds.includes(role.id));
  const isSuperAdmin = assignedRoles.some(
    (role) => role.name.trim().toLowerCase() === "super admin"
  );
  const permissions = mergeRolePermissions(assignedRoles);

  return {
    user,
    roles: assignedRoles,
    permissions,
    isSuperAdmin,
    session,
  };
}

export async function getCurrentAuthContext(): Promise<AuthenticatedUserContext | null> {
  const session = await readSessionFromCookies();
  if (!session) return null;

  const user = await usersRepository.findByKey(session.sub, { bypassCache: true });
  if (!user) return null;
  if (user.status !== "active") return null;
  if (user.sessionVersion !== session.sessionVersion) return null;

  return buildAuthContextForUser(user, session);
}

export async function requireAuth(): Promise<AuthenticatedUserContext> {
  const ctx = await getCurrentAuthContext();
  if (!ctx) {
    throw new AuthorizationError(401, "Authentication required.");
  }
  return ctx;
}

export async function requireAdminDashboard(): Promise<AuthenticatedUserContext> {
  const ctx = await requireAuth();
  if (!canAccessAdminDashboard(ctx)) {
    throw new AuthorizationError(403, "Admin dashboard access is not permitted for your role.");
  }
  return ctx;
}

export async function requirePermission(
  resource: ResourceName,
  action: ResourceAction,
  ownerId?: string
): Promise<AuthenticatedUserContext> {
  const ctx = await requireAuth();
  if (!hasPermission(ctx, resource, action, ownerId)) {
    throw new AuthorizationError(
      403,
      `Missing permission "${resource}:${action}"${ownerId ? " for this record" : ""}.`
    );
  }
  return ctx;
}

export async function signInVerifiedEmail(options: {
  email: string;
  displayName?: string;
  authProvider: "google" | "otp" | "external_idp";
  requestId?: string;
}): Promise<AuthenticatedUserContext> {
  const normalizedEmail = options.email.trim().toLowerCase();
  const allowedEmails = getAllowedAdminEmails();
  const isAllowlisted = allowedEmails.includes(normalizedEmail);

  let user = await usersRepository.findByEmail(normalizedEmail, { bypassCache: true });

  if (!user) {
    if (!isAllowlisted) {
      throw new AuthorizationError(
        403,
        "Account is not authorized. Contact an administrator to be provisioned."
      );
    }

    const superAdminRole = await rolesRepository.findByName("Super Admin");
    if (!superAdminRole) {
      throw new Error(
        "Default 'Super Admin' role is missing. Run workspace provisioning first."
      );
    }

    user = await usersRepository.create({
      email: normalizedEmail,
      displayName: options.displayName?.trim() || normalizedEmail.split("@")[0] || "Admin",
      roleIds: [superAdminRole.id],
      status: "active",
      authProvider: options.authProvider === "otp" ? "google" : options.authProvider,
    });

    await auditLogsRepository.recordEvent({
      actorUserId: user.id,
      action: "USER_AUTO_PROVISIONED",
      entityType: "Users",
      entityId: user.id,
      summary: `Allowlisted administrator ${user.email} provisioned on first sign-in.`,
      requestId: options.requestId ?? "",
    });
  }

  if (user.status !== "active") {
    throw new AuthorizationError(403, `Account status is "${user.status}".`);
  }

  const token = createSessionToken({
    userId: user.id,
    email: user.email,
    sessionVersion: user.sessionVersion,
    authProvider: options.authProvider,
  });

  await setSessionCookie(token);

  const session = {
    sub: user.id,
    email: user.email,
    sessionVersion: user.sessionVersion,
    authProvider: options.authProvider,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7,
  };

  await auditLogsRepository.recordEvent({
    actorUserId: user.id,
    action: "USER_LOGIN",
    entityType: "Users",
    entityId: user.id,
    summary: `Signed in via ${options.authProvider}.`,
    requestId: options.requestId ?? "",
  });

  return buildAuthContextForUser(user, session);
}

export async function revokeAllUserSessions(
  targetUserId: string,
  actorUserId: string,
  requestId = ""
): Promise<UserRecord> {
  const user = await usersRepository.findByKey(targetUserId, { bypassCache: true });
  if (!user) {
    throw new AuthorizationError(403, "Target user not found.");
  }

  const updated = await usersRepository.update(user.id, {
    sessionVersion: user.sessionVersion + 1,
    expectedVersion: user.version,
  });

  await auditLogsRepository.recordEvent({
    actorUserId,
    action: "USER_LOGOUT_ALL",
    entityType: "Users",
    entityId: updated.id,
    summary: `Revoked all active sessions (sessionVersion=${updated.sessionVersion}).`,
    requestId,
  });

  if (actorUserId === targetUserId) {
    await clearSessionCookie();
  }

  return updated;
}

export function handleAuthRouteError(error: unknown): NextResponse {
  if (error instanceof AuthorizationError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.statusCode }
    );
  }
  if (error instanceof CsrfValidationError) {
    return NextResponse.json(
      { error: error.message, code: "CSRF_FAILED" },
      { status: 403 }
    );
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: "Validation failed.",
        code: "VALIDATION_ERROR",
        issues: error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      },
      { status: 400 }
    );
  }
  return NextResponse.json(
    { error: error instanceof Error ? error.message : "Internal server error." },
    { status: 500 }
  );
}
