import { NextResponse } from "next/server";
import { handleAdminApiError } from "@/lib/http/api-error";
import { assertSameOrigin } from "@/lib/security/csrf";
import { requirePermission } from "@/services/auth.service";
import {
  disconnectIntegration,
  type IntegrationKey,
} from "@/services/integrations.service";

const VALID_KEYS = new Set<IntegrationKey>(["gsc", "ga4", "meta_pixel", "meta_graph"]);

export async function POST(
  request: Request,
  context: { params: Promise<{ name: string }> }
) {
  try {
    assertSameOrigin(request);
    const ctx = await requirePermission("settings", "edit");
    const { name } = await context.params;
    if (!VALID_KEYS.has(name as IntegrationKey)) {
      return NextResponse.json({ error: "Unknown integration." }, { status: 404 });
    }

    await disconnectIntegration(name as IntegrationKey, ctx.user.id, ctx.user.email);
    return NextResponse.json({ disconnected: true }, { status: 200 });
  } catch (error) {
    return handleAdminApiError(error);
  }
}
