import { NextResponse } from "next/server";
import { ConcurrencyConflictError } from "@/lib/google/concurrency";
import { SvgSanitizationError } from "@/lib/media/svg-sanitizer";
import { MediaValidationError } from "@/lib/media/validation";
import { DuplicateSlugError, RecordNotFoundError } from "@/repositories/base.repository";
import { handleAuthRouteError } from "@/services/auth.service";
import { ContentValidationError } from "@/services/content.service";

export function handleAdminApiError(error: unknown): NextResponse {
  if (
    error instanceof ContentValidationError ||
    error instanceof MediaValidationError ||
    error instanceof SvgSanitizationError
  ) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  if (error instanceof DuplicateSlugError || error instanceof ConcurrencyConflictError) {
    return NextResponse.json({ error: error.message }, { status: 409 });
  }
  if (error instanceof RecordNotFoundError) {
    return NextResponse.json({ error: error.message }, { status: 404 });
  }
  return handleAuthRouteError(error);
}
