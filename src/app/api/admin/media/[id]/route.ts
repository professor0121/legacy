import { NextResponse } from "next/server";
import { z } from "zod";
import { handleAdminApiError } from "@/lib/http/api-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { mediaVisibilitySchema } from "@/schemas/media.schema";
import { requirePermission } from "@/services/auth.service";
import {
  deleteMediaAsset,
  replaceMediaAssetFile,
  updateMediaMetadata,
} from "@/services/media.service";

const updateMediaMetadataSchema = z.object({
  altText: z.string().optional(),
  title: z.string().optional(),
  caption: z.string().optional(),
  description: z.string().optional(),
  visibility: mediaVisibilitySchema.optional(),
  expectedVersion: z.number().int().min(1),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    const ctx = await requirePermission("media", "view");
    const { id } = await context.params;
    const body = updateMediaMetadataSchema.parse(await request.json());
    const updated = await updateMediaMetadata(ctx, id, body);
    return NextResponse.json({ media: updated }, { status: 200 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    const ctx = await requirePermission("media", "view");
    const { id } = await context.params;

    const formData = await request.formData();
    const file = formData.get("file");
    const expectedVersion = Number(formData.get("expectedVersion") ?? 1);

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Replacement file is required." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const updated = await replaceMediaAssetFile(ctx, id, {
      originalName: file.name,
      mimeType: file.type,
      buffer,
      expectedVersion: Number.isFinite(expectedVersion) && expectedVersion >= 1 ? expectedVersion : 1,
    });

    return NextResponse.json({ media: updated }, { status: 200 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    const ctx = await requirePermission("media", "view");
    const { id } = await context.params;
    await deleteMediaAsset(ctx, id);
    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
