import "server-only";
import { getServerEnv } from "@/config/env";
import {
  ensureDriveFolder,
  findOrCreateRootFolder,
  moveFileToFolder,
} from "@/lib/google/drive.client";
import { runSchemaMigrations, type MigrationReport } from "@/lib/google/migrations";
import { createSpreadsheet } from "@/lib/google/sheets.client";
import { rolesRepository } from "@/repositories/roles.repository";
import {
  navigationSettingsRepository,
  seoSettingsRepository,
  siteSettingsRepository,
  themeSettingsRepository,
} from "@/repositories/settings.repository";
import { usersRepository } from "@/repositories/users.repository";
import type { RolePermissionsMatrix } from "@/schemas/user.schema";

export interface ProvisionedDriveFolders {
  rootFolderId: string;
  mediaRoot: string;
  mediaImages: string;
  mediaPdfs: string;
  mediaVideos: string;
  mediaOther: string;
  contentRoot: string;
  contentPosts: string;
  contentPages: string;
  backups: string;
  exports: string;
}

export async function provisionDriveFolderHierarchy(
  rootFolderId: string
): Promise<ProvisionedDriveFolders> {
  const [mediaRoot, contentRoot, backups, exports] = await Promise.all([
    ensureDriveFolder("Media", rootFolderId),
    ensureDriveFolder("Content", rootFolderId),
    ensureDriveFolder("Backups", rootFolderId),
    ensureDriveFolder("Exports", rootFolderId),
  ]);

  const [mediaImages, mediaPdfs, mediaVideos, mediaOther, contentPosts, contentPages] =
    await Promise.all([
      ensureDriveFolder("Images", mediaRoot),
      ensureDriveFolder("PDFs", mediaRoot),
      ensureDriveFolder("Videos", mediaRoot),
      ensureDriveFolder("Other", mediaRoot),
      ensureDriveFolder("Posts", contentRoot),
      ensureDriveFolder("Pages", contentRoot),
    ]);

  return {
    rootFolderId,
    mediaRoot,
    mediaImages,
    mediaPdfs,
    mediaVideos,
    mediaOther,
    contentRoot,
    contentPosts,
    contentPages,
    backups,
    exports,
  };
}

function buildRoleMatrix(overrides: Partial<RolePermissionsMatrix>): RolePermissionsMatrix {
  const none = {
    view: false,
    create: false,
    edit: false,
    editOwnOnly: false,
    delete: false,
    publish: false,
  };
  return {
    posts: none,
    pages: none,
    categories: none,
    tags: none,
    media: none,
    users: none,
    settings: none,
    adminDashboardAccess: false,
    ...overrides,
  };
}

const fullGrant = {
  view: true,
  create: true,
  edit: true,
  editOwnOnly: false,
  delete: true,
  publish: true,
};

const DEFAULT_ROLES: Array<{
  name: string;
  description: string;
  permissions: RolePermissionsMatrix;
}> = [
  {
    name: "Super Admin",
    description: "Unrestricted control across all CMS resources, security, and system settings.",
    permissions: buildRoleMatrix({
      posts: fullGrant,
      pages: fullGrant,
      categories: fullGrant,
      tags: fullGrant,
      media: fullGrant,
      users: fullGrant,
      settings: fullGrant,
      adminDashboardAccess: true,
    }),
  },
  {
    name: "Administrator",
    description: "Administrative access to content, media, users, and site settings.",
    permissions: buildRoleMatrix({
      posts: fullGrant,
      pages: fullGrant,
      categories: fullGrant,
      tags: fullGrant,
      media: fullGrant,
      users: { ...fullGrant, delete: false },
      settings: { ...fullGrant, delete: false },
      adminDashboardAccess: true,
    }),
  },
  {
    name: "Editor",
    description: "Manage and publish posts, pages, taxonomy, and media.",
    permissions: buildRoleMatrix({
      posts: fullGrant,
      pages: fullGrant,
      categories: { ...fullGrant, publish: false },
      tags: { ...fullGrant, publish: false },
      media: { ...fullGrant, publish: false },
      adminDashboardAccess: true,
    }),
  },
  {
    name: "Author",
    description: "Create, edit, and publish their own posts and upload media.",
    permissions: buildRoleMatrix({
      posts: { view: true, create: true, edit: true, editOwnOnly: true, delete: true, publish: true },
      categories: { view: true, create: false, edit: false, editOwnOnly: false, delete: false, publish: false },
      tags: { view: true, create: true, edit: false, editOwnOnly: false, delete: false, publish: false },
      media: { view: true, create: true, edit: true, editOwnOnly: true, delete: false, publish: false },
      adminDashboardAccess: true,
    }),
  },
  {
    name: "Contributor",
    description: "Create and edit own draft posts without publishing.",
    permissions: buildRoleMatrix({
      posts: { view: true, create: true, edit: true, editOwnOnly: true, delete: false, publish: false },
      tags: { view: true, create: false, edit: false, editOwnOnly: false, delete: false, publish: false },
      media: { view: true, create: true, edit: false, editOwnOnly: true, delete: false, publish: false },
      adminDashboardAccess: true,
    }),
  },
  {
    name: "Subscriber",
    description: "Public reader profile with no admin dashboard access.",
    permissions: buildRoleMatrix({
      adminDashboardAccess: false,
    }),
  },
];

export async function seedDefaultRolesAndSettings(
  spreadsheetId: string,
  folders: ProvisionedDriveFolders,
  adminEmail?: string
): Promise<{ seededRoles: string[]; seededSettings: string[]; seededAdminEmail?: string }> {
  const seededRoles: string[] = [];
  const existingRoles = await rolesRepository.listAll({ bypassCache: true, spreadsheetId });
  const existingRoleNames = new Set(existingRoles.map((r) => r.name.toLowerCase()));

  let superAdminRoleId = existingRoles.find(
    (r) => r.name.toLowerCase() === "super admin"
  )?.id;

  for (const roleDef of DEFAULT_ROLES) {
    if (!existingRoleNames.has(roleDef.name.toLowerCase())) {
      const created = await rolesRepository.create(
        {
          name: roleDef.name,
          description: roleDef.description,
          permissions: roleDef.permissions,
          isSystemRole: true,
        },
        spreadsheetId
      );
      seededRoles.push(created.name);
      if (roleDef.name === "Super Admin") {
        superAdminRoleId = created.id;
      }
    }
  }

  const seededSettings: string[] = [];
  const existingFolders = await siteSettingsRepository.getJson("drive_folders", {
    bypassCache: true,
    spreadsheetId,
  });
  if (!existingFolders) {
    await siteSettingsRepository.setJson("drive_folders", folders, "setup", spreadsheetId);
    seededSettings.push("SiteSettings:drive_folders");
  }

  const existingGeneral = await siteSettingsRepository.getJson("general", {
    bypassCache: true,
    spreadsheetId,
  });
  if (!existingGeneral) {
    const env = getServerEnv();
    await siteSettingsRepository.setJson(
      "general",
      {
        siteName: env.NEXT_PUBLIC_SITE_NAME,
        tagline: "Powered by Google Workspace",
        siteUrl: env.NEXT_PUBLIC_APP_URL,
        defaultLanguage: "en",
        timezone: "UTC",
      },
      "setup",
      spreadsheetId
    );
    seededSettings.push("SiteSettings:general");
  }

  const existingSeo = await seoSettingsRepository.getJson("defaults", {
    bypassCache: true,
    spreadsheetId,
  });
  if (!existingSeo) {
    await seoSettingsRepository.setJson(
      "defaults",
      {
        titleTemplate: "%s | WorkspacePress",
        defaultDescription: "A modern blogging platform backed by Google Workspace.",
        robotsIndex: true,
        robotsFollow: true,
      },
      "setup",
      spreadsheetId
    );
    seededSettings.push("SEOSettings:defaults");
  }

  const existingTheme = await themeSettingsRepository.getJson("theme", {
    bypassCache: true,
    spreadsheetId,
  });
  if (!existingTheme) {
    await themeSettingsRepository.setJson(
      "theme",
      {
        defaultMode: "system",
        primaryColor: "#1d4ed8",
        accentColor: "#0f766e",
      },
      "setup",
      spreadsheetId
    );
    seededSettings.push("ThemeSettings:theme");
  }

  const existingNav = await navigationSettingsRepository.getJson("menus", {
    bypassCache: true,
    spreadsheetId,
  });
  if (!existingNav) {
    await navigationSettingsRepository.setJson(
      "menus",
      {
        header: [
          { label: "Home", href: "/" },
          { label: "Blog", href: "/blog" },
          { label: "About", href: "/pages/about" },
        ],
        footer: [
          { label: "Privacy Policy", href: "/pages/privacy-policy" },
          { label: "Terms", href: "/pages/terms" },
        ],
      },
      "setup",
      spreadsheetId
    );
    seededSettings.push("NavigationSettings:menus");
  }

  let seededAdminEmail: string | undefined;
  const cleanAdminEmail = adminEmail?.trim().toLowerCase();
  if (cleanAdminEmail && cleanAdminEmail !== "admin@example.com" && superAdminRoleId) {
    const existingAdmin = await usersRepository.findByEmail(cleanAdminEmail, {
      bypassCache: true,
      spreadsheetId,
    });
    if (!existingAdmin) {
      await usersRepository.create(
        {
          email: cleanAdminEmail,
          displayName: cleanAdminEmail.split("@")[0] || "Super Admin",
          roleIds: [superAdminRoleId],
          status: "active",
          authProvider: "google",
        },
        spreadsheetId
      );
      seededAdminEmail = cleanAdminEmail;
    }
  }

  return { seededRoles, seededSettings, seededAdminEmail };
}

export interface ProvisionWorkspaceOptions {
  rootFolderId?: string;
  spreadsheetId?: string;
  rootFolderName?: string;
  spreadsheetTitle?: string;
  adminEmail?: string;
}

export interface ProvisionWorkspaceResult {
  rootFolderId: string;
  spreadsheetId: string;
  createdRootFolder: boolean;
  createdSpreadsheet: boolean;
  folders: ProvisionedDriveFolders;
  migration: MigrationReport;
  seededRoles: string[];
  seededSettings: string[];
  seededAdminEmail?: string;
}

function isUsableId(value: string | undefined): value is string {
  return Boolean(value && value.trim() && !value.startsWith("your-"));
}

/**
 * End-to-end idempotent Google Workspace provisioner:
 * 1. Ensures root Drive folder exists
 * 2. Ensures all managed Drive subfolders exist
 * 3. Ensures target Google Spreadsheet exists inside root folder
 * 4. Runs workbook schema migrations across all 21 tabs
 * 5. Seeds default RBAC roles and non-secret settings
 */
export async function provisionGoogleWorkspace(
  options: ProvisionWorkspaceOptions = {}
): Promise<ProvisionWorkspaceResult> {
  const env = getServerEnv();

  let rootFolderId = isUsableId(options.rootFolderId)
    ? options.rootFolderId
    : isUsableId(env.GOOGLE_DRIVE_ROOT_FOLDER_ID)
      ? env.GOOGLE_DRIVE_ROOT_FOLDER_ID
      : undefined;

  let createdRootFolder = false;
  if (!rootFolderId) {
    rootFolderId = await findOrCreateRootFolder(options.rootFolderName ?? "WorkspacePress");
    createdRootFolder = true;
  }

  const folders = await provisionDriveFolderHierarchy(rootFolderId);

  let spreadsheetId = isUsableId(options.spreadsheetId)
    ? options.spreadsheetId
    : isUsableId(env.GOOGLE_SPREADSHEET_ID)
      ? env.GOOGLE_SPREADSHEET_ID
      : undefined;

  let createdSpreadsheet = false;
  if (!spreadsheetId) {
    spreadsheetId = await createSpreadsheet(
      options.spreadsheetTitle ?? "WorkspacePress Data"
    );
    await moveFileToFolder(spreadsheetId, rootFolderId);
    createdSpreadsheet = true;
  }

  const migration = await runSchemaMigrations(spreadsheetId, "Workspace provisioning");
  const seeds = await seedDefaultRolesAndSettings(
    spreadsheetId,
    folders,
    options.adminEmail
  );

  return {
    rootFolderId,
    spreadsheetId,
    createdRootFolder,
    createdSpreadsheet,
    folders,
    migration,
    ...seeds,
  };
}
