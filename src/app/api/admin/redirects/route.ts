import { NextResponse } from "next/server";
import { z } from "zod";
import { handleAdminApiError } from "@/lib/http/api-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { auditLogsRepository } from "@/repositories/audit-logs.repository";
import { redirectsRepository } from "@/repositories/redirects.repository";
import { requirePermission } from "@/services/auth.service";

export const dynamic = "force-dynamic";

const createRedirectSchema = z.object({
  sourcePath: z.string().min(1),
  destinationUrl: z.string().default(""),
  statusCode: z
    .union([z.literal(301), z.literal(302), z.literal(307), z.literal(308), z.literal(410)])
    .default(301),
  isActive: z.boolean().default(true),
});

export async function GET() {
  try {
    await requirePermission("settings", "view");
    const redirects = await redirectsRepository.listAll({ bypassCache: true });
    return NextResponse.json(
      { redirects },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const ctx = await requirePermission("settings", "create");
    const body = createRedirectSchema.parse(await request.json());
    const created = await redirectsRepository.create(body);

    await auditLogsRepository.recordEvent({
      actorUserId: ctx.user.id,
      action: "REDIRECT_CREATED",
      entityType: "Redirects",
      entityId: created.id,
      summary: `Created ${created.statusCode} rule for ${created.sourcePath}.`,
      requestId: "",
    });

    return NextResponse.json({ redirect: created }, { status: 201 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
