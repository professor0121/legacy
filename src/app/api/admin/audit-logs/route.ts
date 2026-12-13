import { NextResponse } from "next/server";
import { handleAdminApiError } from "@/lib/http/api-error";
import { auditLogsRepository } from "@/repositories/audit-logs.repository";
import { requirePermission } from "@/services/auth.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requirePermission("settings", "view");
    const logs = await auditLogsRepository.listAll({ bypassCache: true });
    return NextResponse.json(
      {
        logs: logs.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 500),
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleAdminApiError(error);
  }
}
