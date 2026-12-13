"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { PostCard } from "@/components/blog/post-card";
import { NewsSidebar } from "@/components/home/news-sidebar";
import type { CategoryRecord } from "@/schemas/taxonomy.schema";
import type { PublicPostSummary } from "@/services/public-content.service";

interface EditorialBlogAndNewsGridProps {
  posts: PublicPostSummary[];
  newsPosts: PublicPostSummary[];
  categories: CategoryRecord[];
}

export function EditorialBlogAndNewsGrid({
  posts,
  newsPosts,
  categories,
}: EditorialBlogAndNewsGridProps) {
  const [selectedSlug, setSelectedSlug] = useState<string>("all");

  const visiblePosts = useMemo(() => {
    if (selectedSlug === "all") return posts.slice(0, 6);
    return posts
      .filter((p) => p.categories.some((c) => c.slug === selectedSlug))
      .slice(0, 6);
  }, [posts, selectedSlug]);

  return (
    <section className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-2xl font-bold tracking-tight">Latest Blogs &amp; Guides</h2>
          <p className="text-sm text-muted-foreground">
            Fresh long-form articles, tutorials, and industry analysis from our editorial desk.
          </p>
        </div>
        <Link
          href="/blog"
          className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          All articles
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Category Filter Tabs */}
      {categories.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter articles by category">
          <button
            type="button"
            role="tab"
            aria-selected={selectedSlug === "all"}
            onClick={() => setSelectedSlug("all")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
              selectedSlug === "all"
                ? "bg-primary text-primary-foreground"
                : "border border-border bg-card text-muted-foreground hover:text-foreground"
            }`}
          >
            All Topics
          </button>
          {categories.slice(0, 6).map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={selectedSlug === cat.slug}
              onClick={() => setSelectedSlug(cat.slug)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                selectedSlug === cat.slug
                  ? "bg-primary text-primary-foreground"
                  : "border border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      ) : null}

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {visiblePosts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
              No published articles match this topic yet. Check back soon or{" "}
              <Link href="/blog" className="font-medium text-foreground underline">
                browse all articles
              </Link>
              .
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2">
              {visiblePosts.map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-4">
          <NewsSidebar items={newsPosts} />
        </div>
      </div>
    </section>
  );
}
