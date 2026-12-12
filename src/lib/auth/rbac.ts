import type { RolePermissionsMatrix, RoleRecord, UserRecord } from "@/schemas/user.schema";
import type {
  AuthenticatedUserContext,
  ResourceAction,
  ResourceName,
} from "@/types/auth";

const EMPTY_RESOURCE_PERMS = {
  view: false,
  create: false,
  edit: false,
  editOwnOnly: false,
  delete: false,
  publish: false,
};

export const EMPTY_PERMISSIONS_MATRIX: RolePermissionsMatrix = {
  posts: { ...EMPTY_RESOURCE_PERMS },
  pages: { ...EMPTY_RESOURCE_PERMS },
  categories: { ...EMPTY_RESOURCE_PERMS },
  tags: { ...EMPTY_RESOURCE_PERMS },
  media: { ...EMPTY_RESOURCE_PERMS },
  users: { ...EMPTY_RESOURCE_PERMS },
  settings: { ...EMPTY_RESOURCE_PERMS },
  adminDashboardAccess: false,
};

const RESOURCE_NAMES: ResourceName[] = [
  "posts",
  "pages",
  "categories",
  "tags",
  "media",
  "users",
  "settings",
];

/**
 * Unions multiple RolePermissionsMatrix grants for a user holding multiple roles.
 * A non-restricted edit grant (edit=true, editOwnOnly=false) overrides editOwnOnly=true.
 */
export function mergeRolePermissions(roles: RoleRecord[]): RolePermissionsMatrix {
  if (roles.length === 0) {
    return structuredClone(EMPTY_PERMISSIONS_MATRIX);
  }

  const merged = structuredClone(EMPTY_PERMISSIONS_MATRIX);

  for (const role of roles) {
    if (role.permissions.adminDashboardAccess) {
      merged.adminDashboardAccess = true;
    }

    for (const resource of RESOURCE_NAMES) {
      const incoming = role.permissions[resource];
      const current = merged[resource];

      const hadUnrestrictedEdit = current.edit && !current.editOwnOnly;
      const incomingUnrestrictedEdit = incoming.edit && !incoming.editOwnOnly;

      current.view = current.view || incoming.view;
      current.create = current.create || incoming.create;
      current.edit = current.edit || incoming.edit;
      current.delete = current.delete || incoming.delete;
      current.publish = current.publish || incoming.publish;

      if (hadUnrestrictedEdit || incomingUnrestrictedEdit) {
        current.editOwnOnly = false;
      } else if (current.edit) {
        current.editOwnOnly = current.editOwnOnly || incoming.editOwnOnly;
      }
    }
  }

  return merged;
}

export function canAccessAdminDashboard(ctx: AuthenticatedUserContext): boolean {
  return ctx.isSuperAdmin || ctx.permissions.adminDashboardAccess;
}

export function hasPermission(
  ctx: AuthenticatedUserContext,
  resource: ResourceName,
  action: ResourceAction,
  ownerId?: string
): boolean {
  if (ctx.isSuperAdmin) {
    return true;
  }

  const perm = ctx.permissions[resource];
  if (!perm) return false;

  if (!perm[action]) {
    return false;
  }

  if ((action === "edit" || action === "delete") && perm.editOwnOnly) {
    return Boolean(ownerId && ownerId === ctx.user.id);
  }

  return true;
}

export function sanitizePublicUser(user: UserRecord) {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    avatarDriveFileId: user.avatarDriveFileId,
    bio: user.bio,
    roleIds: user.roleIds,
    status: user.status,
    authProvider: user.authProvider,
    sessionVersion: user.sessionVersion,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    version: user.version,
  };
}
