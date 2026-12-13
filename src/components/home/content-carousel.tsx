"use client";

import { ArrowRight, ChevronLeft, ChevronRight, Clock, Eye, Layers } from "lucide-react";
import Link from "next/link";
import { useRef } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { PublicPostSummary, TopicClusterSummary } from "@/services/public-content.service";

type ContentCarouselProps =
  | {
      variant: "topics";
      title: string;
      subtitle?: string;
      topics: TopicClusterSummary[];
    }
  | {
      variant: "posts";
      title: string;
      subtitle?: string;
      posts: PublicPostSummary[];
      viewAllHref?: string;
    };

export function ContentCarousel(props: ContentCarouselProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);

  const itemsCount = props.variant === "topics" ? props.topics.length : props.posts.length;
  if (itemsCount === 0) return null;

  const scrollTrack = (direction: "prev" | "next") => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(280, Math.round(el.clientWidth * 0.78));
    el.scrollBy({
      left: direction === "next" ? step : -step,
      behavior: "smooth",
    });
  };

  return (
    <section className="mx-auto max-w-6xl space-y-5 px-4 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-2xl font-bold tracking-tight">{props.title}</h2>
          {props.subtitle ? (
            <p className="text-sm text-muted-foreground">{props.subtitle}</p>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          {props.variant === "posts" && props.viewAllHref ? (
            <Link
              href={props.viewAllHref}
              className="mr-2 text-sm font-medium text-primary hover:underline"
            >
              View all →
            </Link>
          ) : null}
          <button
            type="button"
            aria-label={`Scroll ${props.title} left`}
            onClick={() => scrollTrack("prev")}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-xs transition-colors hover:bg-accent"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label={`Scroll ${props.title} right`}
            onClick={() => scrollTrack("next")}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-xs transition-colors hover:bg-accent"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        ref={trackRef}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 [scrollbar-width:thin]"
      >
        {props.variant === "topics"
          ? props.topics.map((topic) => (
              <Link
                key={topic.id}
                href={`/categories/${topic.slug}`}
                className="group min-w-[240px] flex-1 snap-start rounded-xl border border-border bg-card p-5 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md sm:min-w-[260px] sm:max-w-[300px]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Layers className="h-4 w-4" />
                  </span>
                  <Badge variant="secondary">{topic.postCount} articles</Badge>
                </div>
                <h3 className="mt-4 font-semibold tracking-tight group-hover:text-primary">
                  {topic.name}
                </h3>
                <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                  {topic.description || `Explore curated tutorials and articles in ${topic.name}.`}
                </p>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-primary">
                  Explore cluster
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            ))
          : props.posts.map((post) => (
              <Card
                key={post.id}
                className="group flex min-w-[285px] max-w-[340px] flex-none snap-start flex-col overflow-hidden transition-all hover:-translate-y-0.5 hover:shadow-md sm:min-w-[320px]"
              >
                <Link href={`/posts/${post.slug}`} className="block aspect-video overflow-hidden bg-muted">
                  {post.featuredImageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={post.featuredImageUrl}
                      alt={post.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/15 via-accent to-background p-4">
                      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {post.categories[0]?.name ?? "Article"}
                      </span>
                    </div>
                  )}
                </Link>
                <CardContent className="flex flex-1 flex-col justify-between space-y-3 p-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-1.5">
                      {post.categories.slice(0, 2).map((cat) => (
                        <Badge key={cat.id} variant="secondary" className="text-[10px]">
                          {cat.name}
                        </Badge>
                      ))}
                    </div>
                    <Link
                      href={`/posts/${post.slug}`}
                      className="line-clamp-2 block font-semibold leading-snug group-hover:text-primary"
                    >
                      {post.title}
                    </Link>
                    <p className="line-clamp-2 text-xs text-muted-foreground">
                      {post.excerpt || "Read full editorial breakdown."}
                    </p>
                  </div>
                  <div className="flex items-center justify-between border-t border-border/60 pt-2.5 text-[11px] text-muted-foreground">
                    <span>{post.author.displayName}</span>
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {post.readingTime}m
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Eye className="h-3 w-3" />
                        {post.viewCount}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
      </div>
    </section>
  );
}
