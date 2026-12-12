import { getServerEnv } from "@/config/env";

export class CsrfValidationError extends Error {
  constructor(message = "Cross-site request rejected.") {
    super(message);
    this.name = "CsrfValidationError";
  }
}

function extractOrigin(urlValue: string | null): string | null {
  if (!urlValue) return null;
  try {
    return new URL(urlValue).origin;
  } catch {
    return null;
  }
}

/**
 * Verifies same-origin for state-changing API routes using Origin / Referer headers.
 * Rejects requests whose Origin or Referer explicitly mismatches the configured app origin
 * or Host header.
 */
export function assertSameOrigin(request: Request): void {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return;
  }

  const env = getServerEnv();
  const allowedOrigins = new Set<string>();

  const configuredOrigin = extractOrigin(env.NEXT_PUBLIC_APP_URL);
  if (configuredOrigin) {
    allowedOrigins.add(configuredOrigin);
  }

  const hostHeader = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const protoHeader = request.headers.get("x-forwarded-proto") ?? (env.NODE_ENV === "production" ? "https" : "http");
  if (hostHeader) {
    allowedOrigins.add(`${protoHeader}://${hostHeader}`);
    allowedOrigins.add(`http://${hostHeader}`);
    allowedOrigins.add(`https://${hostHeader}`);
  }

  const originHeader = extractOrigin(request.headers.get("origin"));
  if (originHeader) {
    if (!allowedOrigins.has(originHeader)) {
      throw new CsrfValidationError(`Origin "${originHeader}" is not permitted.`);
    }
    return;
  }

  const refererOrigin = extractOrigin(request.headers.get("referer"));
  if (refererOrigin) {
    if (!allowedOrigins.has(refererOrigin)) {
      throw new CsrfValidationError(`Referer origin "${refererOrigin}" is not permitted.`);
    }
    return;
  }

  // In production, require either Origin or Referer on browser state-changing requests
  // unless explicit fetch-metadata sec-fetch-site=same-origin is present.
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
    throw new CsrfValidationError(`Blocked cross-site fetch (${secFetchSite}).`);
  }

  if (env.NODE_ENV === "production" && !secFetchSite) {
    throw new CsrfValidationError("Missing Origin or Referer header on state-changing request.");
  }
}
