import { NextResponse } from "next/server";
import {
  exchangeGoogleOAuthCallback,
  sanitizeRedirectPath,
} from "@/lib/auth/google-oauth";
import { AuthorizationError, signInVerifiedEmail } from "@/services/auth.service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  if (oauthError) {
    return NextResponse.redirect(
      new URL(`/auth/login?error=${encodeURIComponent(oauthError)}`, request.url)
    );
  }

  if (!code || !state) {
    return NextResponse.redirect(new URL("/auth/login?error=missing_oauth_params", request.url));
  }

  try {
    const profile = await exchangeGoogleOAuthCallback(code, state);
    await signInVerifiedEmail({
      email: profile.email,
      displayName: profile.displayName,
      authProvider: "google",
    });

    const destination = sanitizeRedirectPath(profile.redirectTo);
    return NextResponse.redirect(new URL(destination, request.url));
  } catch (error) {
    const codeParam =
      error instanceof AuthorizationError ? "access_denied" : "oauth_callback_failed";
    return NextResponse.redirect(new URL(`/auth/login?error=${codeParam}`, request.url));
  }
}
