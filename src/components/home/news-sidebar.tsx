import { ArrowRight, Newspaper } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import type { PublicPostSummary } from "@/services/public-content.service";

export function NewsSidebar({ items }: { items: PublicPostSummary[] }) {
  return (
    <aside className="space-y-5">
      <div className="rounded-2xl border border-border bg-card p-5">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <Newspaper className="h-4 w-4 text-primary" />
            <h3 className="text-base font-bold tracking-tight">Latest News &amp; Dispatches</h3>
          </div>
          <Link href="/blog" className="text-xs font-medium text-primary hover:underline">
            All →
          </Link>
        </div>

        {items.length === 0 ? (
          <p className="py-6 text-xs text-muted-foreground">
            Recent news &amp; industry updates will appear here once published.
          </p>
        ) : (
          <div className="divide-y divide-border/70">
            {items.slice(0, 5).map((item) => (
              <Link
                key={item.id}
                href={`/posts/${item.slug}`}
                className="group block space-y-1.5 py-3.5 first:pt-4 last:pb-1"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                  <Badge variant="outline" className="text-[10px]">
                    {item.categories[0]?.name ?? "News"}
                  </Badge>
                  <time dateTime={item.publishedAt}>
                    {new Date(item.publishedAt).toLocaleDateString()}
                  </time>
                </div>
                <p className="line-clamp-2 text-sm font-semibold leading-snug group-hover:text-primary">
                  {item.title}
                </p>
                {item.excerpt ? (
                  <p className="line-clamp-1 text-xs text-muted-foreground">{item.excerpt}</p>
                ) : null}
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Sticky Editorial Mini-CTA */}
      <div className="rounded-2xl border border-primary/25 bg-primary/5 p-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-primary">
          Editorial Dispatch
        </p>
        <h4 className="mt-1 text-base font-bold tracking-tight">
          Get weekly SEO &amp; engineering playbooks
        </h4>
        <p className="mt-1.5 text-xs text-muted-foreground">
          Direct updates from our team—zero fluff, practical workflows.
        </p>
        <Link
          href="/contact"
          className="mt-4 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90"
        >
          Join Newsletter
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </aside>
  );
}
