import { NextResponse } from "next/server";
import { z } from "zod";
import { handleAdminApiError } from "@/lib/http/api-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { tagsRepository } from "@/repositories/taxonomy.repository";
import { requirePermission } from "@/services/auth.service";
import { createTag } from "@/services/content.service";

export const dynamic = "force-dynamic";

const createTagPayloadSchema = z.object({
  name: z.string().min(1).max(150),
  slug: z.string().optional(),
  description: z.string().max(1000).optional(),
  seoTitle: z.string().optional(),
  seoDescription: z.string().optional(),
});

export async function GET() {
  try {
    await requirePermission("tags", "view");
    const tags = await tagsRepository.listAll({ bypassCache: true });
    return NextResponse.json(
      { tags },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const ctx = await requirePermission("tags", "create");
    const body = createTagPayloadSchema.parse(await request.json());
    const created = await createTag(ctx, body);
    return NextResponse.json({ tag: created }, { status: 201 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
