import { describe, expect, it, vi } from "vitest";
import { classifyGoogleApiError, withGoogleRetry } from "@/lib/google/retry";

describe("Google API retry policy", () => {
  it("retries transient 429 rate-limit errors and succeeds", async () => {
    let calls = 0;
    const result = await withGoogleRetry(
      async () => {
        calls += 1;
        if (calls < 3) {
          throw { response: { status: 429, data: { error: { message: "Too Many Requests" } } } };
        }
        return "ok";
      },
      { maxRetries: 3, baseDelayMs: 1, maxDelayMs: 5, operationName: "test.429" }
    );

    expect(result).toBe("ok");
    expect(calls).toBe(3);
  });

  it("retries 403 rateLimitExceeded but not permanent 403 forbidden", async () => {
    const rateLimitInfo = classifyGoogleApiError({
      response: {
        status: 403,
        data: { error: { message: "Rate limit", errors: [{ reason: "userRateLimitExceeded" }] } },
      },
    });
    expect(rateLimitInfo.retryable).toBe(true);

    const forbiddenInfo = classifyGoogleApiError({
      response: {
        status: 403,
        data: { error: { message: "Forbidden", errors: [{ reason: "forbidden" }] } },
      },
    });
    expect(forbiddenInfo.retryable).toBe(false);

    const fn = vi.fn().mockRejectedValue({
      response: {
        status: 403,
        data: { error: { message: "Forbidden", errors: [{ reason: "forbidden" }] } },
      },
    });

    await expect(
      withGoogleRetry(fn, { maxRetries: 3, baseDelayMs: 1, operationName: "test.forbidden" })
    ).rejects.toThrow(/\[GoogleAPI:test\.forbidden\]/);
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
