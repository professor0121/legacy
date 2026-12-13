import { ArrowRight, Clock, Eye, TrendingUp } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import type { PublicPostSummary } from "@/services/public-content.service";

export function TopViewedLeaderboard({ posts }: { posts: PublicPostSummary[] }) {
  if (posts.length === 0) return null;

  const [lead, ...runners] = posts.slice(0, 5);

  return (
    <section className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
            <TrendingUp className="h-3.5 w-3.5" />
            Most Read &amp; Trending
          </div>
          <h2 className="text-2xl font-bold tracking-tight">Top Blogs by Views</h2>
        </div>
        <Link href="/blog?sort=popular" className="text-sm font-medium text-primary hover:underline">
          View full rankings →
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* #1 Top Post Highlight Card */}
        {lead ? (
          <div className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-shadow hover:shadow-md lg:col-span-6">
            <Link href={`/posts/${lead.slug}`} className="relative block aspect-video overflow-hidden bg-muted">
              {lead.featuredImageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={lead.featuredImageUrl}
                  alt={lead.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/20 via-accent to-background p-6">
                  <span className="text-sm font-semibold text-muted-foreground">
                    #1 Most Viewed Story
                  </span>
                </div>
              )}
              <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1 text-xs font-bold text-primary-foreground shadow">
                #01 Top Read
              </span>
              <span className="absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-xs">
                <Eye className="h-3.5 w-3.5" />
                {lead.viewCount} views
              </span>
            </Link>

            <div className="flex flex-1 flex-col justify-between space-y-4 p-6">
              <div className="space-y-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {lead.categories.slice(0, 2).map((cat) => (
                    <Link key={cat.id} href={`/categories/${cat.slug}`}>
                      <Badge variant="secondary">{cat.name}</Badge>
                    </Link>
                  ))}
                </div>
                <Link
                  href={`/posts/${lead.slug}`}
                  className="block text-xl font-bold leading-snug tracking-tight group-hover:text-primary"
                >
                  {lead.title}
                </Link>
                <p className="line-clamp-3 text-sm text-muted-foreground">
                  {lead.excerpt || "Read the top-performing guide from our editorial team."}
                </p>
              </div>

              <div className="flex items-center justify-between border-t border-border/60 pt-3 text-xs text-muted-foreground">
                <span>
                  By <strong className="text-foreground">{lead.author.displayName}</strong> ·{" "}
                  {lead.readingTime} min read
                </span>
                <Link
                  href={`/posts/${lead.slug}`}
                  className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                >
                  Read now
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        ) : null}

        {/* #2-#5 Ranked List */}
        <div className="flex flex-col justify-between gap-3 lg:col-span-6">
          {runners.length === 0 ? (
            <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-border p-8 text-sm text-muted-foreground">
              Publish more articles to populate the trending leaderboard.
            </div>
          ) : (
            runners.map((post, idx) => (
              <Link
                key={post.id}
                href={`/posts/${post.slug}`}
                className="group flex items-start gap-4 rounded-xl border border-border bg-card p-4 transition-all hover:border-primary/40 hover:shadow-sm"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted font-mono text-sm font-bold text-muted-foreground group-hover:bg-primary group-hover:text-primary-foreground">
                  0{idx + 2}
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                    {post.categories[0] ? (
                      <span className="font-semibold text-primary">{post.categories[0].name}</span>
                    ) : null}
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {post.readingTime} min
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium text-foreground">
                      <Eye className="h-3 w-3 text-primary" />
                      {post.viewCount} views
                    </span>
                  </div>
                  <h3 className="line-clamp-2 text-sm font-semibold leading-snug group-hover:text-primary">
                    {post.title}
                  </h3>
                </div>
                <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
              </Link>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
