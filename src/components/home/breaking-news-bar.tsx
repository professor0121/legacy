"use client";

import { ChevronLeft, ChevronRight, Flame, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { PublicPostSummary } from "@/services/public-content.service";

export function BreakingNewsBar({ items }: { items: PublicPostSummary[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const safeItems = items.slice(0, 5);
  const activeIndex = safeItems.length > 0 ? index % safeItems.length : 0;

  useEffect(() => {
    if (paused || safeItems.length <= 1) return;
    if (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % safeItems.length);
    }, 5000);

    return () => clearInterval(timer);
  }, [paused, safeItems.length]);

  if (dismissed || safeItems.length === 0) return null;

  const active = safeItems[activeIndex]!;

  return (
    <div
      className="border-b border-border bg-primary/5 text-xs"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      aria-label="Latest editorial dispatches"
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary-foreground">
            <Flame className="h-3 w-3" />
            Trending
          </span>
          <Link
            href={`/posts/${active.slug}`}
            key={active.id}
            className="truncate font-medium text-foreground transition-opacity hover:text-primary hover:underline"
          >
            {active.title}
          </Link>
          {active.categories[0] ? (
            <span className="hidden shrink-0 text-muted-foreground sm:inline">
              · {active.categories[0].name}
            </span>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {safeItems.length > 1 ? (
            <>
              <button
                type="button"
                aria-label="Previous news dispatch"
                onClick={() =>
                  setIndex((prev) => (prev - 1 + safeItems.length) % safeItems.length)
                }
                className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Next news dispatch"
                onClick={() => setIndex((prev) => (prev + 1) % safeItems.length)}
                className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </>
          ) : null}
          <button
            type="button"
            aria-label="Dismiss announcement bar"
            onClick={() => setDismissed(true)}
            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
