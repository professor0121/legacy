import { NextResponse } from "next/server";
import { z } from "zod";
import { handleAdminApiError } from "@/lib/http/api-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { pagesRepository } from "@/repositories/pages.repository";
import { contentStatusSchema } from "@/schemas/google-record.schema";
import { requirePermission } from "@/services/auth.service";
import { deletePageWithDoc, updatePageWithDoc } from "@/services/content.service";
import { readContentDocument } from "@/services/docs-content.service";

export const dynamic = "force-dynamic";

const updatePagePayloadSchema = z.object({
  title: z.string().min(1).max(300).optional(),
  slug: z.string().optional(),
  content: z
    .object({
      schemaVersion: z.literal(1),
      blocks: z.array(z.any()),
    })
    .optional(),
  featuredMediaId: z.string().optional(),
  parentPageId: z.string().optional(),
  template: z.string().optional(),
  menuOrder: z.number().int().min(0).optional(),
  status: contentStatusSchema.optional(),
  canonicalUrl: z.string().optional(),
  seoTitle: z.string().optional(),
  seoDescription: z.string().optional(),
  ogMediaId: z.string().optional(),
  robotsIndex: z.boolean().optional(),
  robotsFollow: z.boolean().optional(),
  saveSnapshot: z.boolean().optional(),
  expectedVersion: z.number().int().min(1),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission("pages", "view");
    const { id } = await context.params;
    const page = await pagesRepository.findByKey(id, { bypassCache: true });
    if (!page) {
      return NextResponse.json({ error: "Page not found." }, { status: 404 });
    }
    const doc = await readContentDocument(page.contentDocId);
    return NextResponse.json(
      { page, content: doc.document },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    const ctx = await requirePermission("pages", "view");
    const { id } = await context.params;
    const body = updatePagePayloadSchema.parse(await request.json());
    const updated = await updatePageWithDoc(ctx, id, body);
    return NextResponse.json({ page: updated }, { status: 200 });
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
    const ctx = await requirePermission("pages", "view");
    const { id } = await context.params;
    await deletePageWithDoc(ctx, id);
    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
