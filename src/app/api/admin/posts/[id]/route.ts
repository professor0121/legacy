import { NextResponse } from "next/server";
import { z } from "zod";
import { handleAdminApiError } from "@/lib/http/api-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { contentStatusSchema, visibilitySchema } from "@/schemas/google-record.schema";
import { requirePermission } from "@/services/auth.service";
import {
  deletePostWithDoc,
  getPostWithDoc,
  updatePostWithDoc,
} from "@/services/content.service";

export const dynamic = "force-dynamic";

const updatePostPayloadSchema = z.object({
  title: z.string().min(1).max(300).optional(),
  slug: z.string().optional(),
  excerpt: z.string().max(1000).optional(),
  content: z
    .object({
      schemaVersion: z.literal(1),
      blocks: z.array(z.any()),
    })
    .optional(),
  featuredMediaId: z.string().optional(),
  galleryMediaIds: z.array(z.string()).optional(),
  categoryIds: z.array(z.string()).optional(),
  tagIds: z.array(z.string()).optional(),
  status: contentStatusSchema.optional(),
  visibility: visibilitySchema.optional(),
  publishedAt: z.string().optional(),
  scheduledAt: z.string().optional(),
  allowComments: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  canonicalUrl: z.string().optional(),
  seoTitle: z.string().optional(),
  seoDescription: z.string().optional(),
  seoKeywords: z.string().optional(),
  ogMediaId: z.string().optional(),
  robotsIndex: z.boolean().optional(),
  robotsFollow: z.boolean().optional(),
  structuredDataJson: z.string().optional(),
  saveSnapshot: z.boolean().optional(),
  expectedVersion: z.number().int().min(1),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requirePermission("posts", "view");
    const { id } = await context.params;
    const data = await getPostWithDoc(ctx, id);
    if (!data) {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }
    return NextResponse.json(data, { status: 200, headers: { "Cache-Control": "no-store" } });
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
    const ctx = await requirePermission("posts", "view");
    const { id } = await context.params;
    const body = updatePostPayloadSchema.parse(await request.json());
    const updated = await updatePostWithDoc(ctx, id, body);
    return NextResponse.json({ post: updated }, { status: 200 });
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
    const ctx = await requirePermission("posts", "view");
    const { id } = await context.params;
    await deletePostWithDoc(ctx, id);
    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
