import { NextResponse } from "next/server";
import { z } from "zod";
import { handleAdminApiError } from "@/lib/http/api-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { postsRepository } from "@/repositories/posts.repository";
import { categoriesRepository, tagsRepository } from "@/repositories/taxonomy.repository";
import { contentStatusSchema, uuidSchema, visibilitySchema } from "@/schemas/google-record.schema";
import { requirePermission } from "@/services/auth.service";
import { bulkManagePosts, createPostWithDoc } from "@/services/content.service";

export const dynamic = "force-dynamic";

const contentDocumentSchema = z.object({
  schemaVersion: z.literal(1),
  blocks: z.array(z.any()),
});

const createPostPayloadSchema = z.object({
  title: z.string().min(1).max(300),
  slug: z.string().optional(),
  excerpt: z.string().max(1000).optional(),
  content: contentDocumentSchema.optional(),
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
});

const bulkActionSchema = z.object({
  ids: z.array(uuidSchema).min(1),
  action: z.enum(["publish", "draft", "archive", "delete"]),
});

export async function GET() {
  try {
    await requirePermission("posts", "view");
    const [posts, categories, tags] = await Promise.all([
      postsRepository.listAll({ bypassCache: true }),
      categoriesRepository.listAll({ bypassCache: true }),
      tagsRepository.listAll({ bypassCache: true }),
    ]);

    return NextResponse.json(
      {
        posts: posts.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
        categories,
        tags,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const ctx = await requirePermission("posts", "create");
    const body = createPostPayloadSchema.parse(await request.json());
    const created = await createPostWithDoc(ctx, body);
    return NextResponse.json({ post: created }, { status: 201 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    assertSameOrigin(request);
    const ctx = await requirePermission("posts", "view");
    const body = bulkActionSchema.parse(await request.json());
    const result = await bulkManagePosts(ctx, body.ids, body.action);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
