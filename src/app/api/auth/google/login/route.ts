import { NextResponse } from "next/server";
import { createGoogleLoginUrl, isGoogleStaffOAuthConfigured } from "@/lib/auth/google-oauth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isGoogleStaffOAuthConfigured()) {
    return NextResponse.redirect(
      new URL("/auth/login?error=google_oauth_unconfigured", request.url)
    );
  }

  const { searchParams } = new URL(request.url);
  const nextPath = searchParams.get("next") ?? "/admin";

  try {
    const authUrl = await createGoogleLoginUrl(nextPath);
    return NextResponse.redirect(authUrl);
  } catch {
    return NextResponse.redirect(new URL("/auth/login?error=oauth_init_failed", request.url));
  }
}
