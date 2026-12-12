import { NextResponse } from "next/server";
import { checkGoogleWorkspaceConfig } from "@/config/env";
import { workspacePublicCache } from "@/lib/cache/memory-cache";
import { validateWorkbookSchema } from "@/lib/google/migrations";
import { handleAuthRouteError, requirePermission } from "@/services/auth.service";
import { runWorkspaceIntegrityCheck } from "@/services/integrity.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requirePermission("settings", "view");

    const config = checkGoogleWorkspaceConfig();
    if (!config.configured) {
      return NextResponse.json(
        {
          configured: false,
          missingKeys: config.missingKeys,
          cache: workspacePublicCache.stats(),
        },
        { status: 200, headers: { "Cache-Control": "no-store" } }
      );
    }

    const [validation, integrity] = await Promise.all([
      validateWorkbookSchema(),
      runWorkspaceIntegrityCheck(),
    ]);

    return NextResponse.json(
      {
        configured: true,
        validation,
        integrity,
        cache: workspacePublicCache.stats(),
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleAuthRouteError(error);
  }
}
