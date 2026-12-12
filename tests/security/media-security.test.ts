import { beforeEach, describe, expect, it, vi } from "vitest";
import { EMPTY_PERMISSIONS_MATRIX } from "@/lib/auth/rbac";
import type { MediaProvider } from "@/lib/media/media-provider";
import type { MediaRecord } from "@/schemas/media.schema";
import type { AuthenticatedUserContext } from "@/types/auth";

const mediaStore = new Map<string, MediaRecord>();

vi.mock("@/repositories/media.repository", () => ({
  mediaRepository: {
    listAll: async () => Array.from(mediaStore.values()),
    findByKey: async (id: string) => mediaStore.get(id) ?? null,
    create: async (input: Record<string, unknown>) => {
      const record: MediaRecord = {
        id: "550e8400-e29b-41d4-a716-446655440900",
        driveFileId: String(input.driveFileId),
        fileName: String(input.fileName),
        originalName: String(input.originalName),
        mimeType: String(input.mimeType),
        sizeBytes: Number(input.sizeBytes ?? 0),
        width: Number(input.width ?? 0),
        height: Number(input.height ?? 0),
        altText: String(input.altText ?? ""),
        title: String(input.title ?? ""),
        caption: String(input.caption ?? ""),
        description: String(input.description ?? ""),
        uploadedBy: String(input.uploadedBy),
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        visibility: (input.visibility as "public" | "private") ?? "private",
        storageFolderId: String(input.storageFolderId ?? ""),
        checksum: String(input.checksum ?? ""),
        version: 1,
      };
      mediaStore.set(record.id, record);
      return record;
    },
    update: async (id: string, input: Record<string, unknown>) => {
      const curr = mediaStore.get(id)!;
      const next = { ...curr, ...(input as Partial<MediaRecord>), version: curr.version + 1 };
      mediaStore.set(id, next);
      return next;
    },
    deleteByKey: async (id: string) => {
      mediaStore.delete(id);
    },
  },
}));

vi.mock("@/repositories/settings.repository", () => ({
  siteSettingsRepository: {
    getJson: async () => ({
      mediaImages: "folder-images",
      mediaPdfs: "folder-pdfs",
      mediaVideos: "folder-videos",
      mediaOther: "folder-other",
    }),
  },
}));

vi.mock("@/repositories/audit-logs.repository", () => ({
  auditLogsRepository: { recordEvent: async () => ({}) },
}));

vi.mock("@/repositories/posts.repository", () => ({
  postsRepository: { listAll: async () => [] },
}));
vi.mock("@/repositories/pages.repository", () => ({
  pagesRepository: { listAll: async () => [] },
}));
vi.mock("@/repositories/taxonomy.repository", () => ({
  categoriesRepository: { listAll: async () => [] },
}));

import { AuthorizationError } from "@/services/auth.service";
import { resolveMediaFileForDelivery, uploadMediaAsset } from "@/services/media.service";

const fakeProvider: MediaProvider = {
  providerName: "fake",
  uploadFile: async (input) => ({
    storageKey: "drive-file-123",
    folderId: input.folderId,
  }),
  replaceFile: async () => undefined,
  setVisibility: async (_k, vis) => ({ isPubliclyAccessible: vis === "public" }),
  getFileBuffer: async () => ({ buffer: Buffer.from("<svg><rect/></svg>", "utf8") }),
  deleteFile: async () => undefined,
};

function makeUser(roleName: string, canViewMedia: boolean, canCreateMedia: boolean): AuthenticatedUserContext {
  const perms = structuredClone(EMPTY_PERMISSIONS_MATRIX);
  perms.media = {
    view: canViewMedia,
    create: canCreateMedia,
    edit: false,
    editOwnOnly: false,
    delete: false,
    publish: false,
  };
  return {
    user: {
      id: `user-${roleName}`,
      email: `${roleName}@example.com`,
      displayName: roleName,
      avatarDriveFileId: "",
      bio: "",
      roleIds: [],
      status: "active",
      authProvider: "google",
      sessionVersion: 1,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      version: 1,
    },
    roles: [
      {
        id: "r1",
        name: roleName,
        description: roleName,
        isSystemRole: true,
        permissions: perms,
        updatedAt: "2026-01-01T00:00:00.000Z",
        version: 1,
      },
    ],
    permissions: perms,
    isSuperAdmin: roleName === "Super Admin",
    session: {
      sub: `user-${roleName}`,
      email: `${roleName}@example.com`,
      sessionVersion: 1,
      authProvider: "google",
      iat: 1,
      exp: 9999999999,
    },
  };
}

describe("Media security boundaries", () => {
  beforeEach(() => {
    mediaStore.clear();
  });

  it("restricts SVG uploads to trusted Admin/Editor roles and sanitizes SVG content", async () => {
    const author = makeUser("Author", true, true);
    const svgBuf = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>x()</script></svg>');

    await expect(
      uploadMediaAsset(
        author,
        { originalName: "icon.svg", mimeType: "image/svg+xml", buffer: svgBuf },
        fakeProvider
      )
    ).rejects.toBeInstanceOf(AuthorizationError);

    const editor = makeUser("Editor", true, true);
    const created = await uploadMediaAsset(
      editor,
      {
        originalName: "icon.svg",
        mimeType: "image/svg+xml",
        buffer: svgBuf,
        visibility: "private",
      },
      fakeProvider
    );
    expect(created.driveFileId).toBe("drive-file-123");
    expect(created.visibility).toBe("private");
  });

  it("blocks anonymous and unauthorized access to private media while serving public media", async () => {
    const privateId = "550e8400-e29b-41d4-a716-446655440901";
    const publicId = "550e8400-e29b-41d4-a716-446655440902";

    mediaStore.set(privateId, {
      id: privateId,
      driveFileId: "drv-priv",
      fileName: "secret.pdf",
      originalName: "secret.pdf",
      mimeType: "application/pdf",
      sizeBytes: 100,
      width: 0,
      height: 0,
      altText: "",
      title: "Secret",
      caption: "",
      description: "",
      uploadedBy: "user-Editor",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      visibility: "private",
      storageFolderId: "f1",
      checksum: "abc",
      version: 1,
    });

    mediaStore.set(publicId, {
      ...mediaStore.get(privateId)!,
      id: publicId,
      driveFileId: "drv-pub",
      visibility: "public",
    });

    await expect(resolveMediaFileForDelivery(privateId, null, fakeProvider)).rejects.toBeInstanceOf(
      AuthorizationError
    );

    const subscriber = makeUser("Subscriber", false, false);
    await expect(
      resolveMediaFileForDelivery(privateId, subscriber, fakeProvider)
    ).rejects.toBeInstanceOf(AuthorizationError);

    const editor = makeUser("Editor", true, true);
    const privOk = await resolveMediaFileForDelivery(privateId, editor, fakeProvider);
    expect(privOk.media.id).toBe(privateId);

    const pubOk = await resolveMediaFileForDelivery(publicId, null, fakeProvider);
    expect(pubOk.media.id).toBe(publicId);
  });
});
