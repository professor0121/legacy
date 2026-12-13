import type { Metadata } from "next";
import Link from "next/link";
import { Layers } from "lucide-react";
import { TopicClustersSection } from "@/components/home/topic-clusters";
import { ConversionCtaBanner } from "@/components/home/cta-banner";
import { Badge } from "@/components/ui/badge";
import { getPublicHighlights, getPublicSiteShell, listPublicPosts } from "@/services/public-content.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Topics & Knowledge Archives",
  description: "Explore structured topic hubs, categories, and tag archives.",
};

export default async function TopicsPage() {
  const [shell, highlights, blogData] = await Promise.all([
    getPublicSiteShell(),
    getPublicHighlights(),
    listPublicPosts({ pageSize: 1 }),
  ]);

  return (
    <div className="space-y-12 pb-12">
      <section className="border-b border-border bg-primary/[0.04] py-10">
        <div className="mx-auto max-w-6xl space-y-3 px-4 sm:px-6">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
            <Layers className="h-4 w-4" />
            Topic Directory
          </span>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Topics &amp; Knowledge Hubs
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
            Browse curated subject clusters, tutorials, and evergreen guides organized by topic.
          </p>
        </div>
      </section>

      <TopicClustersSection clusters={highlights.topicClusters} />

      {blogData.tags.length > 0 ? (
        <section className="mx-auto max-w-6xl space-y-4 px-4 sm:px-6">
          <h2 className="text-xl font-bold tracking-tight">Popular Tags</h2>
          <div className="flex flex-wrap gap-2">
            {blogData.tags.map((tag) => (
              <Link key={tag.id} href={`/tags/${tag.slug}`}>
                <Badge variant="outline" className="px-3 py-1 text-xs hover:bg-accent">
                  #{tag.name}
                </Badge>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <ConversionCtaBanner variant="mid-page" siteName={shell.siteName} />
    </div>
  );
}
