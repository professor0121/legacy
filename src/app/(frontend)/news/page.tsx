import type { Metadata } from "next";
import Link from "next/link";
import { Newspaper } from "lucide-react";
import { PostCard } from "@/components/blog/post-card";
import { ConversionCtaBanner } from "@/components/home/cta-banner";
import { TopViewedLeaderboard } from "@/components/home/top-viewed-section";
import { getPublicHighlights, getPublicSiteShell } from "@/services/public-content.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "News & Editorial Dispatches",
  description: "Latest industry news, product updates, and timely editorial briefings.",
};

export default async function NewsPage() {
  const [shell, highlights] = await Promise.all([getPublicSiteShell(), getPublicHighlights()]);
  const newsItems =
    highlights.newsPosts.length > 0 ? highlights.newsPosts : highlights.latestPosts;

  return (
    <div className="space-y-12 pb-12">
      <section className="border-b border-border bg-primary/[0.04] py-10">
        <div className="mx-auto max-w-6xl space-y-3 px-4 sm:px-6">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
            <Newspaper className="h-4 w-4" />
            Newsroom &amp; Updates
          </span>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Latest News &amp; Editorial Dispatches
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
            Timely coverage, ecosystem shifts, and concise briefings curated by the {shell.siteName}{" "}
            editorial team.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6">
        {newsItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
            No news dispatches published yet.{" "}
            <Link href="/blog" className="font-medium text-primary underline">
              Explore all articles
            </Link>
            .
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {newsItems.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        )}
      </section>

      <TopViewedLeaderboard posts={highlights.topViewed} />
      <ConversionCtaBanner variant="mid-page" siteName={shell.siteName} />
    </div>
  );
}
