import { NextResponse } from "next/server";
import { z } from "zod";
import { handleAdminApiError } from "@/lib/http/api-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { categoriesRepository } from "@/repositories/taxonomy.repository";
import { requirePermission } from "@/services/auth.service";
import { createCategory } from "@/services/content.service";

export const dynamic = "force-dynamic";

const createCategoryPayloadSchema = z.object({
  name: z.string().min(1).max(150),
  slug: z.string().optional(),
  description: z.string().max(1000).optional(),
  parentCategoryId: z.string().optional(),
  seoTitle: z.string().optional(),
  seoDescription: z.string().optional(),
});

export async function GET() {
  try {
    await requirePermission("categories", "view");
    const categories = await categoriesRepository.listAll({ bypassCache: true });
    return NextResponse.json(
      { categories },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const ctx = await requirePermission("categories", "create");
    const body = createCategoryPayloadSchema.parse(await request.json());
    const created = await createCategory(ctx, body);
    return NextResponse.json({ category: created }, { status: 201 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
