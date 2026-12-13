import { ArrowRight, BookOpen } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import type { TopicClusterSummary } from "@/services/public-content.service";

export function TopicClustersSection({ clusters }: { clusters: TopicClusterSummary[] }) {
  if (clusters.length === 0) return null;

  return (
    <section className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-2xl font-bold tracking-tight">Topic Clusters &amp; Archives</h2>
          <p className="text-sm text-muted-foreground">
            Deep-dive knowledge hubs organized for structured learning and discovery.
          </p>
        </div>
        <Link href="/blog" className="text-sm font-medium text-primary hover:underline">
          Browse directory →
        </Link>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {clusters.slice(0, 6).map((cluster) => (
          <div
            key={cluster.id}
            className="flex flex-col justify-between rounded-2xl border border-border bg-card p-6 transition-shadow hover:shadow-md"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <Link
                  href={`/categories/${cluster.slug}`}
                  className="inline-flex items-center gap-2 text-lg font-bold tracking-tight hover:text-primary"
                >
                  <BookOpen className="h-4 w-4 text-primary" />
                  {cluster.name}
                </Link>
                <Badge variant="secondary">{cluster.postCount} posts</Badge>
              </div>
              <p className="line-clamp-2 text-xs text-muted-foreground">
                {cluster.description || `Core guides and editorial articles on ${cluster.name}.`}
              </p>

              {cluster.topPosts.length > 0 ? (
                <ul className="space-y-2 border-t border-border/60 pt-3">
                  {cluster.topPosts.map((post) => (
                    <li key={post.id}>
                      <Link
                        href={`/posts/${post.slug}`}
                        className="flex items-center justify-between gap-2 text-xs font-medium text-foreground/90 hover:text-primary hover:underline"
                      >
                        <span className="truncate">{post.title}</span>
                        <span className="shrink-0 text-[11px] text-muted-foreground">
                          {post.readingTime}m
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>

            <Link
              href={`/categories/${cluster.slug}`}
              className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              View all in {cluster.name}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}
