"use client";

import { ArrowRight, Calendar, ChevronLeft, ChevronRight, Clock, Eye, Pause, Play, Sparkles } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import type { PublicHighlightsPayload, PublicPostSummary } from "@/services/public-content.service";

interface AnimatedFeaturedSliderProps {
  initialSlides: PublicPostSummary[];
  onHighlightsSync?: (payload: PublicHighlightsPayload) => void;
}

const SLIDE_INTERVAL_MS = 5500;
const POLL_INTERVAL_MS = 60000;

export function AnimatedFeaturedSlider({
  initialSlides,
  onHighlightsSync,
}: AnimatedFeaturedSliderProps) {
  const [polledSlides, setPolledSlides] = useState<PublicPostSummary[] | null>(null);
  const [current, setCurrent] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const slides = polledSlides ?? initialSlides;

  const safeLength = slides.length;
  const activeIdx = safeLength > 0 ? current % safeLength : 0;

  const goNext = useCallback(() => {
    if (safeLength <= 1) return;
    setCurrent((prev) => (prev + 1) % safeLength);
  }, [safeLength]);

  const goPrev = useCallback(() => {
    if (safeLength <= 1) return;
    setCurrent((prev) => (prev - 1 + safeLength) % safeLength);
  }, [safeLength]);

  // Auto-advance timer (respects prefers-reduced-motion and hover/focus pause)
  useEffect(() => {
    if (isPaused || safeLength <= 1) return;
    if (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const timer = setInterval(goNext, SLIDE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [isPaused, safeLength, goNext]);

  // Live auto-update poll against /api/public/highlights when tab is visible
  useEffect(() => {
    let active = true;

    const syncHighlights = async () => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") {
        return;
      }
      try {
        const res = await fetch("/api/public/highlights", { cache: "no-store" });
        if (!res.ok) return;
        const payload = (await res.json()) as PublicHighlightsPayload;
        if (!active) return;
        if (Array.isArray(payload.featuredSlides) && payload.featuredSlides.length > 0) {
          setPolledSlides(payload.featuredSlides);
        }
        setLastSyncedAt(payload.generatedAt);
        onHighlightsSync?.(payload);
      } catch {
        // Keep current SSR slides on transient network error
      }
    };

    const poll = setInterval(() => {
      void syncHighlights();
    }, POLL_INTERVAL_MS);

    return () => {
      active = false;
      clearInterval(poll);
    };
  }, [onHighlightsSync]);

  if (slides.length === 0) {
    return (
      <div className="flex h-full min-h-[340px] flex-col justify-between rounded-2xl border border-dashed border-border bg-card/60 p-8 shadow-sm">
        <div className="space-y-3">
          <Badge variant="secondary" className="w-fit gap-1.5">
            <Sparkles className="h-3.5 w-3.5" />
            Editorial Spotlight
          </Badge>
          <h2 className="text-2xl font-bold tracking-tight">
            Fresh Editorial Stories &amp; Playbooks
          </h2>
          <p className="text-sm text-muted-foreground">
            Featured articles, deep-dive guides, and reader highlights appear here automatically
            as new stories are published.
          </p>
        </div>
        <div className="pt-6">
          <Link
            href="/guides"
            className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Explore Guides
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  const activeSlide = slides[activeIdx]!;

  return (
    <div
      className="group relative overflow-hidden rounded-2xl border border-border bg-card shadow-md"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") goNext();
        if (e.key === "ArrowLeft") goPrev();
      }}
      tabIndex={0}
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured articles slider"
    >
      {/* Visual header / cover */}
      <Link href={`/posts/${activeSlide.slug}`} className="relative block aspect-video overflow-hidden bg-muted">
        {activeSlide.featuredImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={activeSlide.featuredImageUrl}
            alt={activeSlide.title}
            loading={activeIdx === 0 ? "eager" : "lazy"}
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/20 via-accent to-background p-6">
            <span className="text-center text-lg font-semibold text-foreground/80">
              {activeSlide.categories[0]?.name ?? "Editorial Feature"}
            </span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2">
          <Badge className="bg-primary text-primary-foreground">
            {activeSlide.isFeatured ? "Featured" : "Spotlight"}
          </Badge>
          {activeSlide.categories[0] ? (
            <Badge variant="secondary">{activeSlide.categories[0].name}</Badge>
          ) : null}
        </div>
        {lastSyncedAt ? (
          <span
            title={`Auto-synced at ${new Date(lastSyncedAt).toLocaleTimeString()}`}
            className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Live
          </span>
        ) : null}
      </Link>

      {/* Content area */}
      <div className="space-y-3 p-5 sm:p-6">
        <Link
          href={`/posts/${activeSlide.slug}`}
          className="block text-xl font-bold leading-snug tracking-tight transition-colors hover:text-primary"
        >
          {activeSlide.title}
        </Link>
        <p className="line-clamp-2 text-sm text-muted-foreground">
          {activeSlide.excerpt || "Read the full editorial breakdown and actionable insights."}
        </p>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-muted-foreground">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-medium text-foreground">{activeSlide.author.displayName}</span>
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              {new Date(activeSlide.publishedAt).toLocaleDateString()}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {activeSlide.readingTime} min
            </span>
            <span className="inline-flex items-center gap-1">
              <Eye className="h-3.5 w-3.5" />
              {activeSlide.viewCount}
            </span>
          </div>

          <Link
            href={`/posts/${activeSlide.slug}`}
            className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
          >
            Read article
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Controls & animated indicator pills */}
        {safeLength > 1 ? (
          <div className="flex items-center justify-between gap-3 border-t border-border/70 pt-3">
            <div className="flex flex-1 items-center gap-1.5" role="tablist" aria-label="Choose slide">
              {slides.map((slide, idx) => {
                const isSelected = idx === activeIdx;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    aria-label={`Slide ${idx + 1}: ${slide.title}`}
                    onClick={() => setCurrent(idx)}
                    className={`relative h-1.5 overflow-hidden rounded-full transition-all ${
                      isSelected ? "w-10 bg-primary/25" : "w-4 bg-muted hover:bg-muted-foreground/40"
                    }`}
                  >
                    {isSelected ? (
                      <span
                        key={`prog-${activeIdx}-${isPaused ? "paused" : "play"}`}
                        className={`block h-full bg-primary ${
                          isPaused
                            ? "w-full"
                            : "w-full origin-left animate-[sliderProgress_5.5s_linear_forwards]"
                        }`}
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label={isPaused ? "Resume auto slider" : "Pause auto slider"}
                onClick={() => setIsPaused((prev) => !prev)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                aria-label="Previous slide"
                onClick={goPrev}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Next slide"
                onClick={goNext}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
