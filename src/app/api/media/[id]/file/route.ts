import { NextResponse } from "next/server";
import { AuthorizationError, getCurrentAuthContext } from "@/services/auth.service";
import { resolveMediaFileForDelivery } from "@/services/media.service";
import { MediaValidationError } from "@/lib/media/validation";

export const dynamic = "force-dynamic";

const SANDBOXED_MIMES = new Set(["image/svg+xml", "application/pdf"]);

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const currentCtx = await getCurrentAuthContext();
    const { media, buffer } = await resolveMediaFileForDelivery(id, currentCtx);

    const url = new URL(request.url);
    const forceDownload = url.searchParams.get("download") === "1";

    const headers = new Headers();
    headers.set("Content-Type", media.mimeType);
    headers.set("Content-Length", String(buffer.length));
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set(
      "Cache-Control",
      media.visibility === "public" ? "public, max-age=3600, stale-while-revalidate=86400" : "private, no-store"
    );

    if (SANDBOXED_MIMES.has(media.mimeType)) {
      headers.set("Content-Security-Policy", "sandbox; default-src 'none'; style-src 'unsafe-inline'");
    }

    const safeDownloadName = media.fileName.replace(/["\r\n]/g, "");
    headers.set(
      "Content-Disposition",
      `${forceDownload ? "attachment" : "inline"}; filename="${safeDownloadName}"`
    );

    return new NextResponse(new Uint8Array(buffer), { status: 200, headers });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    if (error instanceof MediaValidationError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    return NextResponse.json({ error: "Unable to serve media asset." }, { status: 500 });
  }
}
