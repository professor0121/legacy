import "server-only";
import { createHash } from "node:crypto";
import { hasPermission } from "@/lib/auth/rbac";
import { googleDriveMediaProvider } from "@/lib/media/google-drive-media.provider";
import { processImageBuffer } from "@/lib/media/image-processor";
import type { MediaProvider } from "@/lib/media/media-provider";
import { sanitizeSvgContent } from "@/lib/media/svg-sanitizer";
import {
  MediaValidationError,
  validateMediaUpload,
  type MediaCategory,
} from "@/lib/media/validation";
import { auditLogsRepository } from "@/repositories/audit-logs.repository";
import { mediaRepository } from "@/repositories/media.repository";
import { pagesRepository } from "@/repositories/pages.repository";
import { postsRepository } from "@/repositories/posts.repository";
import { siteSettingsRepository } from "@/repositories/settings.repository";
import { categoriesRepository } from "@/repositories/taxonomy.repository";
import type { MediaRecord } from "@/schemas/media.schema";
import { AuthorizationError } from "@/services/auth.service";
import type { AuthenticatedUserContext } from "@/types/auth";

export interface MediaUsageReference {
  entityType: "Post" | "Page" | "Category";
  entityId: string;
  title: string;
  field: string;
}

export interface MediaWithUsage extends MediaRecord {
  url: string;
  usage: MediaUsageReference[];
}

function canUploadSvg(ctx: AuthenticatedUserContext): boolean {
  if (ctx.isSuperAdmin || hasPermission(ctx, "settings", "edit")) {
    return true;
  }
  return ctx.roles.some((r) =>
    ["super admin", "administrator", "editor"].includes(r.name.trim().toLowerCase())
  );
}

async function resolveTargetFolderId(category: MediaCategory): Promise<string> {
  const folders = await siteSettingsRepository.getJson<{
    mediaImages?: string;
    mediaPdfs?: string;
    mediaVideos?: string;
    mediaOther?: string;
  }>("drive_folders");

  const folderId =
    category === "image"
      ? folders?.mediaImages
      : category === "pdf"
        ? folders?.mediaPdfs
        : category === "video"
          ? folders?.mediaVideos
          : folders?.mediaOther;

  if (!folderId) {
    throw new Error(
      "Google Drive media folders are not provisioned. Run workspace setup first."
    );
  }
  return folderId;
}

export async function uploadMediaAsset(
  ctx: AuthenticatedUserContext,
  input: {
    originalName: string;
    mimeType: string;
    buffer: Buffer;
    visibility?: "public" | "private";
    altText?: string;
    title?: string;
    caption?: string;
    description?: string;
  },
  provider: MediaProvider = googleDriveMediaProvider
): Promise<MediaWithUsage> {
  if (!hasPermission(ctx, "media", "create")) {
    throw new AuthorizationError(403, "Missing permission media:create.");
  }

  const { spec, safeFileName } = validateMediaUpload({
    originalName: input.originalName,
    mimeType: input.mimeType,
    buffer: input.buffer,
  });

  let finalBuffer = input.buffer;
  let width = 0;
  let height = 0;

  if (spec.mimeType === "image/svg+xml") {
    if (!canUploadSvg(ctx)) {
      throw new AuthorizationError(
        403,
        "SVG uploads are restricted to trusted Administrator/Editor roles."
      );
    }
    const sanitizedSvg = sanitizeSvgContent(input.buffer.toString("utf8"));
    finalBuffer = Buffer.from(sanitizedSvg, "utf8");
  } else if (spec.category === "image") {
    const processed = await processImageBuffer(input.buffer, spec.mimeType);
    finalBuffer = processed.buffer;
    width = processed.width;
    height = processed.height;
  }

  const finalChecksum = createHash("sha256").update(finalBuffer).digest("hex");
  const folderId = await resolveTargetFolderId(spec.category);
  const visibility = input.visibility ?? "public";
  const stampedFileName = `${Date.now()}-${safeFileName}`;

  const uploaded = await provider.uploadFile({
    buffer: finalBuffer,
    fileName: stampedFileName,
    mimeType: spec.mimeType,
    folderId,
    visibility,
  });

  try {
    const created = await mediaRepository.create({
      driveFileId: uploaded.storageKey,
      fileName: stampedFileName,
      originalName: input.originalName,
      mimeType: spec.mimeType,
      sizeBytes: finalBuffer.length,
      width,
      height,
      altText: input.altText ?? "",
      title: input.title ?? input.originalName,
      caption: input.caption ?? "",
      description: input.description ?? "",
      uploadedBy: ctx.user.id,
      visibility,
      storageFolderId: uploaded.folderId,
      checksum: finalChecksum,
    });

    await auditLogsRepository.recordEvent({
      actorUserId: ctx.user.id,
      action: "MEDIA_UPLOADED",
      entityType: "Media",
      entityId: created.id,
      summary: `Uploaded "${created.originalName}" (${created.mimeType}, ${created.visibility}).`,
      requestId: "",
    });

    return {
      ...created,
      url: `/api/media/${created.id}/file`,
      usage: [],
    };
  } catch (error) {
    await provider.deleteFile(uploaded.storageKey).catch(() => undefined);
    throw error;
  }
}

export async function listMediaLibraryWithUsage(
  ctx: AuthenticatedUserContext
): Promise<MediaWithUsage[]> {
  if (!hasPermission(ctx, "media", "view")) {
    throw new AuthorizationError(403, "Missing permission media:view.");
  }

  const [mediaItems, posts, pages, categories] = await Promise.all([
    mediaRepository.listAll({ bypassCache: true }),
    postsRepository.listAll({ bypassCache: true }),
    pagesRepository.listAll({ bypassCache: true }),
    categoriesRepository.listAll({ bypassCache: true }),
  ]);

  const usageMap = new Map<string, MediaUsageReference[]>();
  const addRef = (mediaId: string, ref: MediaUsageReference) => {
    if (!mediaId) return;
    const list = usageMap.get(mediaId) ?? [];
    list.push(ref);
    usageMap.set(mediaId, list);
  };

  for (const post of posts) {
    addRef(post.featuredMediaId, {
      entityType: "Post",
      entityId: post.id,
      title: post.title,
      field: "featuredMediaId",
    });
    addRef(post.ogMediaId, {
      entityType: "Post",
      entityId: post.id,
      title: post.title,
      field: "ogMediaId",
    });
    for (const gid of post.galleryMediaIds) {
      addRef(gid, {
        entityType: "Post",
        entityId: post.id,
        title: post.title,
        field: "galleryMediaIds",
      });
    }
  }

  for (const page of pages) {
    addRef(page.featuredMediaId, {
      entityType: "Page",
      entityId: page.id,
      title: page.title,
      field: "featuredMediaId",
    });
    addRef(page.ogMediaId, {
      entityType: "Page",
      entityId: page.id,
      title: page.title,
      field: "ogMediaId",
    });
  }

  for (const cat of categories) {
    addRef(cat.mediaId, {
      entityType: "Category",
      entityId: cat.id,
      title: cat.name,
      field: "mediaId",
    });
  }

  return mediaItems
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((item) => ({
      ...item,
      url: `/api/media/${item.id}/file`,
      usage: usageMap.get(item.id) ?? [],
    }));
}

export async function updateMediaMetadata(
  ctx: AuthenticatedUserContext,
  id: string,
  input: {
    altText?: string;
    title?: string;
    caption?: string;
    description?: string;
    visibility?: "public" | "private";
    expectedVersion: number;
  },
  provider: MediaProvider = googleDriveMediaProvider
): Promise<MediaRecord> {
  const existing = await mediaRepository.findByKey(id, { bypassCache: true });
  if (!existing) {
    throw new MediaValidationError(`Media not found: ${id}`);
  }

  if (!hasPermission(ctx, "media", "edit", existing.uploadedBy)) {
    throw new AuthorizationError(403, "Missing permission media:edit for this asset.");
  }

  if (input.visibility && input.visibility !== existing.visibility) {
    await provider.setVisibility(existing.driveFileId, input.visibility);
  }

  const updated = await mediaRepository.update(id, {
    altText: input.altText,
    title: input.title,
    caption: input.caption,
    description: input.description,
    visibility: input.visibility,
    expectedVersion: input.expectedVersion,
  });

  await auditLogsRepository.recordEvent({
    actorUserId: ctx.user.id,
    action: "MEDIA_UPDATED",
    entityType: "Media",
    entityId: updated.id,
    summary: `Updated media "${updated.originalName}" (visibility=${updated.visibility}).`,
    requestId: "",
  });

  return updated;
}

export async function replaceMediaAssetFile(
  ctx: AuthenticatedUserContext,
  id: string,
  input: {
    originalName: string;
    mimeType: string;
    buffer: Buffer;
    expectedVersion: number;
  },
  provider: MediaProvider = googleDriveMediaProvider
): Promise<MediaRecord> {
  const existing = await mediaRepository.findByKey(id, { bypassCache: true });
  if (!existing) {
    throw new MediaValidationError(`Media not found: ${id}`);
  }

  if (!hasPermission(ctx, "media", "edit", existing.uploadedBy)) {
    throw new AuthorizationError(403, "Missing permission media:edit for this asset.");
  }

  const { spec, safeFileName } = validateMediaUpload({
    originalName: input.originalName,
    mimeType: input.mimeType,
    buffer: input.buffer,
  });

  let finalBuffer = input.buffer;
  let width = 0;
  let height = 0;

  if (spec.mimeType === "image/svg+xml") {
    if (!canUploadSvg(ctx)) {
      throw new AuthorizationError(403, "SVG uploads require trusted Editor/Admin roles.");
    }
    finalBuffer = Buffer.from(sanitizeSvgContent(input.buffer.toString("utf8")), "utf8");
  } else if (spec.category === "image") {
    const processed = await processImageBuffer(input.buffer, spec.mimeType);
    finalBuffer = processed.buffer;
    width = processed.width;
    height = processed.height;
  }

  await provider.replaceFile({
    storageKey: existing.driveFileId,
    buffer: finalBuffer,
    mimeType: spec.mimeType,
  });

  const updated = await mediaRepository.update(id, {
    fileName: `${Date.now()}-${safeFileName}`,
    originalName: input.originalName,
    mimeType: spec.mimeType,
    sizeBytes: finalBuffer.length,
    width,
    height,
    checksum: createHash("sha256").update(finalBuffer).digest("hex"),
    expectedVersion: input.expectedVersion,
  });

  await auditLogsRepository.recordEvent({
    actorUserId: ctx.user.id,
    action: "MEDIA_REPLACED",
    entityType: "Media",
    entityId: updated.id,
    summary: `Replaced file content for media ${updated.id} with "${updated.originalName}".`,
    requestId: "",
  });

  return updated;
}

export async function deleteMediaAsset(
  ctx: AuthenticatedUserContext,
  id: string,
  provider: MediaProvider = googleDriveMediaProvider
): Promise<void> {
  const existing = await mediaRepository.findByKey(id, { bypassCache: true });
  if (!existing) {
    throw new MediaValidationError(`Media not found: ${id}`);
  }

  if (!hasPermission(ctx, "media", "delete", existing.uploadedBy)) {
    throw new AuthorizationError(403, "Missing permission media:delete for this asset.");
  }

  await mediaRepository.deleteByKey(id);
  await provider.deleteFile(existing.driveFileId).catch(() => undefined);

  await auditLogsRepository.recordEvent({
    actorUserId: ctx.user.id,
    action: "MEDIA_DELETED",
    entityType: "Media",
    entityId: id,
    summary: `Deleted media "${existing.originalName}" (Drive file ${existing.driveFileId} trashed).`,
    requestId: "",
  });
}

export async function resolveMediaFileForDelivery(
  id: string,
  currentCtx: AuthenticatedUserContext | null,
  provider: MediaProvider = googleDriveMediaProvider
): Promise<{
  media: MediaRecord;
  buffer: Buffer;
}> {
  const media = await mediaRepository.findByKey(id, { bypassCache: true });
  if (!media) {
    throw new MediaValidationError("Media asset not found.");
  }

  if (media.visibility === "private") {
    if (!currentCtx) {
      throw new AuthorizationError(401, "Authentication required for private media.");
    }
    const allowed =
      hasPermission(currentCtx, "media", "view") ||
      currentCtx.user.id === media.uploadedBy;
    if (!allowed) {
      throw new AuthorizationError(403, "Access denied to private media asset.");
    }
  }

  const file = await provider.getFileBuffer(media.driveFileId);
  return {
    media,
    buffer: file.buffer,
  };
}
