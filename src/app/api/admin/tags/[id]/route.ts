import { NextResponse } from "next/server";
import { z } from "zod";
import { handleAdminApiError } from "@/lib/http/api-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { slugify } from "@/lib/utils";
import { tagsRepository } from "@/repositories/taxonomy.repository";
import { taxonomyStatusSchema } from "@/schemas/google-record.schema";
import { requirePermission } from "@/services/auth.service";

const updateTagSchema = z.object({
  name: z.string().min(1).max(150).optional(),
  slug: z.string().optional(),
  description: z.string().max(1000).optional(),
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
    await requirePermission("tags", "edit");
    const { id } = await context.params;
    const body = updateTagSchema.parse(await request.json());
    const updated = await tagsRepository.update(id, {
      ...body,
      slug: body.slug ? slugify(body.slug) : undefined,
    });
    return NextResponse.json({ tag: updated }, { status: 200 });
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
    await requirePermission("tags", "delete");
    const { id } = await context.params;
    await tagsRepository.deleteByKey(id);
    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
