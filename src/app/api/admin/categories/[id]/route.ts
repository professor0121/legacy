import { NextResponse } from "next/server";
import { z } from "zod";
import { handleAdminApiError } from "@/lib/http/api-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { slugify } from "@/lib/utils";
import { categoriesRepository } from "@/repositories/taxonomy.repository";
import { taxonomyStatusSchema } from "@/schemas/google-record.schema";
import { requirePermission } from "@/services/auth.service";

const updateCategorySchema = z.object({
  name: z.string().min(1).max(150).optional(),
  slug: z.string().optional(),
  description: z.string().max(1000).optional(),
  parentCategoryId: z.string().optional(),
  seoTitle: z.string().optional(),
  seoDescription: z.string().optional(),
  status: taxonomyStatusSchema.optional(),
  expectedVersion: z.number().int().min(1),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    await requirePermission("categories", "edit");
    const { id } = await context.params;
    const body = updateCategorySchema.parse(await request.json());
    if (body.parentCategoryId === id) {
      return NextResponse.json({ error: "Category cannot be its own parent." }, { status: 400 });
    }
    const updated = await categoriesRepository.update(id, {
      ...body,
      slug: body.slug ? slugify(body.slug) : undefined,
    });
    return NextResponse.json({ category: updated }, { status: 200 });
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
    await requirePermission("categories", "delete");
    const { id } = await context.params;
    await categoriesRepository.deleteByKey(id);
    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
