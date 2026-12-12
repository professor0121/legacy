import { NextResponse } from "next/server";
import { z } from "zod";
import { handleAdminApiError } from "@/lib/http/api-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { uuidSchema } from "@/schemas/google-record.schema";
import { requirePermission } from "@/services/auth.service";
import {
  deleteMediaAsset,
  listMediaLibraryWithUsage,
  uploadMediaAsset,
} from "@/services/media.service";

export const dynamic = "force-dynamic";

const bulkDeleteSchema = z.object({
  ids: z.array(uuidSchema).min(1),
});

export async function GET() {
  try {
    const ctx = await requirePermission("media", "view");
    const media = await listMediaLibraryWithUsage(ctx);
    return NextResponse.json(
      { media },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const ctx = await requirePermission("media", "create");

    const formData = await request.formData();
    const files = formData.getAll("files").filter((f): f is File => f instanceof File);
    const singleFile = formData.get("file");
    if (files.length === 0 && singleFile instanceof File) {
      files.push(singleFile);
    }

    if (files.length === 0) {
      return NextResponse.json({ error: "No files provided in multipart upload." }, { status: 400 });
    }

    const visibilityRaw = formData.get("visibility");
    const visibility = visibilityRaw === "private" ? "private" : "public";
    const altText = typeof formData.get("altText") === "string" ? String(formData.get("altText")) : "";

    const uploaded = [];
    for (const file of files) {
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const item = await uploadMediaAsset(ctx, {
        originalName: file.name,
        mimeType: file.type,
        buffer,
        visibility,
        altText,
      });
      uploaded.push(item);
    }

    return NextResponse.json({ uploaded }, { status: 201 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    assertSameOrigin(request);
    const ctx = await requirePermission("media", "view");
    const body = bulkDeleteSchema.parse(await request.json());

    let deletedCount = 0;
    for (const id of body.ids) {
      await deleteMediaAsset(ctx, id);
      deletedCount += 1;
    }

    return NextResponse.json({ deletedCount }, { status: 200 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
