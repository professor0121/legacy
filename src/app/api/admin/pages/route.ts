import { NextResponse } from "next/server";
import { z } from "zod";
import { handleAdminApiError } from "@/lib/http/api-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { pagesRepository } from "@/repositories/pages.repository";
import { contentStatusSchema } from "@/schemas/google-record.schema";
import { requirePermission } from "@/services/auth.service";
import { createPageWithDoc } from "@/services/content.service";

export const dynamic = "force-dynamic";

const createPagePayloadSchema = z.object({
  title: z.string().min(1).max(300),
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
});

export async function GET() {
  try {
    await requirePermission("pages", "view");
    const pages = await pagesRepository.listAll({ bypassCache: true });
    return NextResponse.json(
      {
        pages: pages.sort((a, b) => a.menuOrder - b.menuOrder || b.updatedAt.localeCompare(a.updatedAt)),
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
    const ctx = await requirePermission("pages", "create");
    const body = createPagePayloadSchema.parse(await request.json());
    const created = await createPageWithDoc(ctx, body);
    return NextResponse.json({ page: created }, { status: 201 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
