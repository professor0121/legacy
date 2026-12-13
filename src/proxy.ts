import { NextResponse, type NextRequest } from "next/server";
import { checkGoogleWorkspaceConfig } from "@/config/env";
import { redirectsRepository } from "@/repositories/redirects.repository";

const IGNORED_PREFIXES = ["/_next", "/api", "/admin", "/auth", "/favicon.ico", "/robots.txt", "/sitemap.xml"];

export async function proxy(request: NextRequest) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return NextResponse.next();
  }

  const pathname = request.nextUrl.pathname;
  if (IGNORED_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return NextResponse.next();
  }

  const config = checkGoogleWorkspaceConfig();
  if (!config.configured) {
    return NextResponse.next();
  }

  try {
    const rule = await redirectsRepository.findActiveByPath(pathname);
    if (!rule) {
      return NextResponse.next();
    }

    if (rule.statusCode === 410) {
      return new NextResponse("410 Gone — This content has been permanently removed.", {
        status: 410,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    }

    const dest = rule.destinationUrl.trim();
    if (!dest) {
      return NextResponse.next();
    }

    if (dest.startsWith("/")) {
      const targetUrl = new URL(dest, request.url);
      return NextResponse.redirect(targetUrl, rule.statusCode);
    }

    if (dest.startsWith("https://") || dest.startsWith("http://")) {
      return NextResponse.redirect(dest, rule.statusCode);
    }

    return NextResponse.next();
  } catch {
    return NextResponse.next();
  }
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
