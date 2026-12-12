const DANGEROUS_TAG_RE =
  /<\s*(script|foreignObject|iframe|object|embed|applet|meta|link|base)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>|<\s*(script|foreignObject|iframe|object|embed|applet|meta|link|base)\b[^>]*\/?>/gi;

const EVENT_HANDLER_ATTR_RE = /\s+on[a-z0-9_-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
const JAVASCRIPT_URI_RE =
  /\s+(?:href|xlink:href|src)\s*=\s*(?:"\s*(?:javascript|vbscript|data:text\/html)[^"]*"|'\s*(?:javascript|vbscript|data:text\/html)[^']*')/gi;
const EXTERNAL_USE_RE =
  /<\s*use\b[^>]*(?:href|xlink:href)\s*=\s*(?:"https?:\/\/[^"]*"|'https?:\/\/[^']*')[^>]*\/?>/gi;

export class SvgSanitizationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SvgSanitizationError";
  }
}

/**
 * Sanitizes untrusted SVG XML by removing executable scripts, foreignObject tags,
 * inline event handlers, javascript: URIs, and external <use> SSRF references.
 */
export function sanitizeSvgContent(rawSvg: string): string {
  if (!rawSvg || !rawSvg.toLowerCase().includes("<svg")) {
    throw new SvgSanitizationError("Input does not contain a valid <svg> root element.");
  }

  let cleaned = rawSvg
    .replace(/<!DOCTYPE[\s\S]*?>/gi, "")
    .replace(/<!ENTITY[\s\S]*?>/gi, "")
    .replace(DANGEROUS_TAG_RE, "")
    .replace(EXTERNAL_USE_RE, "")
    .replace(EVENT_HANDLER_ATTR_RE, "")
    .replace(JAVASCRIPT_URI_RE, "");

  // Also strip CSS expression() or javascript: inside style attributes/blocks
  cleaned = cleaned.replace(/expression\s*\([^)]*\)/gi, "").replace(/javascript\s*:/gi, "");

  if (!/<svg\b/i.test(cleaned)) {
    throw new SvgSanitizationError("Sanitized SVG no longer contains an <svg> root element.");
  }

  return cleaned.trim();
}
