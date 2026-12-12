import type { GoogleApiErrorInfo, RetryPolicyOptions } from "@/types/google-workspace";

const RETRYABLE_HTTP_CODES = new Set([408, 429, 500, 502, 503, 504]);
const RATE_LIMIT_REASONS = new Set([
  "rateLimitExceeded",
  "userRateLimitExceeded",
  "quotaExceeded",
  "sharingRateLimitExceeded",
]);
const TRANSIENT_NETWORK_CODES = new Set([
  "ECONNRESET",
  "ETIMEDOUT",
  "ENOTFOUND",
  "EAI_AGAIN",
  "EPIPE",
  "UND_ERR_CONNECT_TIMEOUT",
]);

interface ErrorLike {
  code?: unknown;
  status?: unknown;
  message?: unknown;
  response?: {
    status?: unknown;
    data?: {
      error?: {
        code?: unknown;
        message?: unknown;
        errors?: Array<{ reason?: unknown }>;
      };
    };
  };
  errors?: Array<{ reason?: unknown }>;
}

export function classifyGoogleApiError(error: unknown): GoogleApiErrorInfo {
  const err = (error ?? {}) as ErrorLike;

  const statusCodeRaw =
    err.response?.status ??
    err.status ??
    (typeof err.code === "number" ? err.code : undefined);
  const statusCode = typeof statusCodeRaw === "number" ? statusCodeRaw : undefined;

  const reasonRaw =
    err.response?.data?.error?.errors?.[0]?.reason ?? err.errors?.[0]?.reason;
  const reason = typeof reasonRaw === "string" ? reasonRaw : undefined;

  const netCode = typeof err.code === "string" ? err.code : undefined;

  const message =
    (typeof err.response?.data?.error?.message === "string"
      ? err.response.data.error.message
      : undefined) ??
    (typeof err.message === "string" ? err.message : "Unknown Google API error");

  const isRateLimit403 =
    statusCode === 403 && reason !== undefined && RATE_LIMIT_REASONS.has(reason);

  const retryable =
    (statusCode !== undefined && RETRYABLE_HTTP_CODES.has(statusCode)) ||
    isRateLimit403 ||
    (netCode !== undefined && TRANSIENT_NETWORK_CODES.has(netCode));

  return {
    statusCode,
    reason,
    message,
    retryable,
  };
}

function computeBackoffDelayMs(attempt: number, baseDelayMs: number, maxDelayMs: number): number {
  const exponential = Math.min(maxDelayMs, baseDelayMs * 2 ** attempt);
  const jitter = Math.floor(Math.random() * Math.max(1, Math.floor(exponential * 0.35)));
  return Math.min(maxDelayMs, exponential + jitter);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Executes a Google API operation with truncated exponential backoff and jitter
 * on transient network errors, 429s, 403 rate limits, and 5xx responses.
 */
export async function withGoogleRetry<T>(
  operation: () => Promise<T>,
  options: RetryPolicyOptions
): Promise<T> {
  const maxDelayMs = options.maxDelayMs ?? 15000;
  let lastError: unknown;

  for (let attempt = 0; attempt <= options.maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      const info = classifyGoogleApiError(error);

      if (!info.retryable || attempt === options.maxRetries) {
        const errMessage = `[GoogleAPI:${options.operationName}] ${info.message}${
          info.statusCode ? ` (HTTP ${info.statusCode})` : ""
        }`;
        const wrapped = new Error(errMessage, { cause: error });
        throw wrapped;
      }

      const delayMs = computeBackoffDelayMs(attempt, options.baseDelayMs, maxDelayMs);
      await sleep(delayMs);
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Google API operation failed");
}
