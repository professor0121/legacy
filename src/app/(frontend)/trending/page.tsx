import type { Metadata } from "next";
import { Flame } from "lucide-react";
import { PostCard } from "@/components/blog/post-card";
import { ConversionCtaBanner } from "@/components/home/cta-banner";
import { TopViewedLeaderboard } from "@/components/home/top-viewed-section";
import { getPublicHighlights, getPublicSiteShell, listPublicPosts } from "@/services/public-content.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Trending & Most Read Articles",
  description: "Reader favorites ranked by live views, engagement, and editorial highlights.",
};

export default async function TrendingPage() {
  const [shell, highlights, popular] = await Promise.all([
    getPublicSiteShell(),
    getPublicHighlights(),
    listPublicPosts({ sort: "popular", pageSize: 12 }),
  ]);

  return (
    <div className="space-y-12 pb-12">
      <section className="border-b border-border bg-primary/[0.04] py-10">
        <div className="mx-auto max-w-6xl space-y-3 px-4 sm:px-6">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
            <Flame className="h-4 w-4" />
            Popular Reads
          </span>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Trending &amp; Most Read
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
            The highest-performing tutorials, deep dives, and editorial stories ranked by reader
            views on {shell.siteName}.
          </p>
        </div>
      </section>

      <TopViewedLeaderboard posts={highlights.topViewed} />

      {popular.items.length > 0 ? (
        <section className="mx-auto max-w-6xl space-y-5 px-4 sm:px-6">
          <h2 className="text-2xl font-bold tracking-tight">Popular Archive</h2>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {popular.items.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        </section>
      ) : null}

      <ConversionCtaBanner variant="footer-banner" siteName={shell.siteName} />
    </div>
  );
}
