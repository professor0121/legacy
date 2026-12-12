import { describe, expect, it, vi } from "vitest";
import { BoundedTtlCache } from "@/lib/cache/memory-cache";
import { withWriteLock } from "@/lib/google/concurrency";

describe("Bounded TTL cache and single-writer concurrency lock", () => {
  it("evicts oldest entry when max capacity is reached and invalidates by prefix", () => {
    const cache = new BoundedTtlCache(2);
    cache.set("posts:1", "one", 60);
    cache.set("posts:2", "two", 60);
    cache.set("pages:1", "page", 60);

    expect(cache.get("posts:1")).toBeUndefined();
    expect(cache.get("posts:2")).toBe("two");
    expect(cache.get("pages:1")).toBe("page");

    cache.invalidatePrefix("posts:");
    expect(cache.get("posts:2")).toBeUndefined();
    expect(cache.get("pages:1")).toBe("page");
  });

  it("expires entries after TTL elapses", () => {
    vi.useFakeTimers();
    const cache = new BoundedTtlCache(10);
    cache.set("k", "val", 1);
    expect(cache.get("k")).toBe("val");

    vi.advanceTimersByTime(1500);
    expect(cache.get("k")).toBeUndefined();
    vi.useRealTimers();
  });

  it("serializes concurrent writes sharing the same lock key", async () => {
    const events: string[] = [];

    await Promise.all([
      withWriteLock("Posts", async () => {
        events.push("start-1");
        await new Promise((r) => setTimeout(r, 20));
        events.push("end-1");
      }),
      withWriteLock("Posts", async () => {
        events.push("start-2");
        await new Promise((r) => setTimeout(r, 5));
        events.push("end-2");
      }),
    ]);

    expect(events).toEqual(["start-1", "end-1", "start-2", "end-2"]);
  });
});
