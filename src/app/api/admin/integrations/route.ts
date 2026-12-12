import { NextResponse } from "next/server";
import { z } from "zod";
import { handleAdminApiError } from "@/lib/http/api-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { integrationLogsRepository } from "@/repositories/integration-logs.repository";
import { requirePermission } from "@/services/auth.service";
import {
  ga4ConfigSchema,
  getIntegrationsOverview,
  gscConfigSchema,
  metaGraphConfigSchema,
  metaPixelConfigSchema,
  saveIntegrationConfig,
} from "@/services/integrations.service";

export const dynamic = "force-dynamic";

const patchIntegrationsSchema = z.object({
  gsc: gscConfigSchema.optional(),
  ga4: ga4ConfigSchema.optional(),
  metaPixel: metaPixelConfigSchema.optional(),
  metaGraph: metaGraphConfigSchema.extend({ accessToken: z.string().optional() }).optional(),
});

export async function GET() {
  try {
    await requirePermission("settings", "view");
    const [overview, logs] = await Promise.all([
      getIntegrationsOverview(),
      integrationLogsRepository.listAll({ bypassCache: true }).catch(() => []),
    ]);

    return NextResponse.json(
      {
        overview,
        logs: logs.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 30),
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    assertSameOrigin(request);
    const ctx = await requirePermission("settings", "edit");
    const body = patchIntegrationsSchema.parse(await request.json());
    const overview = await saveIntegrationConfig(body, ctx.user.id, ctx.user.email);
    return NextResponse.json({ overview }, { status: 200 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
