import { NextResponse } from "next/server";
import { getPublicHighlights } from "@/services/public-content.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const highlights = await getPublicHighlights();
    return NextResponse.json(highlights, {
      status: 200,
      headers: {
        "Cache-Control": "public, max-age=30, stale-while-revalidate=60",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to load public highlights." },
      { status: 500 }
    );
  }
}
