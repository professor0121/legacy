import { NextResponse } from "next/server";
import { checkGoogleWorkspaceHealth } from "@/services/google-workspace.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const report = await checkGoogleWorkspaceHealth();
    const httpStatus = report.overallStatus === "error" ? 503 : 200;

    return NextResponse.json(report, {
      status: httpStatus,
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        overallStatus: "error",
        timestamp: new Date().toISOString(),
        message: error instanceof Error ? error.message : "Health check failed.",
      },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
