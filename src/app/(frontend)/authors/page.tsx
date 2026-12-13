import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, User, Users } from "lucide-react";
import { ConversionCtaBanner } from "@/components/home/cta-banner";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getPublicSiteShell, listPublicAuthorsWithStats } from "@/services/public-content.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Editorial Authors & Contributors",
  description: "Meet the writers, engineers, and editors behind our articles and guides.",
};

export default async function AuthorsDirectoryPage() {
  const [shell, authors] = await Promise.all([
    getPublicSiteShell(),
    listPublicAuthorsWithStats(),
  ]);

  return (
    <div className="space-y-12 pb-12">
      <section className="border-b border-border bg-primary/[0.04] py-10">
        <div className="mx-auto max-w-6xl space-y-3 px-4 sm:px-6">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
            <Users className="h-4 w-4" />
            Editorial Team
          </span>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Authors &amp; Contributors
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
            Explore profiles and published articles from the contributors writing on {shell.siteName}.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        {authors.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
            Contributor profiles will appear here as articles are published.
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {authors.map((author) => (
              <Card key={author.id} className="flex flex-col justify-between">
                <CardHeader className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <User className="h-5 w-5" />
                    </span>
                    <Badge variant="secondary">
                      {author.postCount} article{author.postCount === 1 ? "" : "s"}
                    </Badge>
                  </div>
                  <CardTitle className="text-xl">
                    <Link href={`/authors/${author.id}`} className="hover:text-primary hover:underline">
                      {author.displayName}
                    </Link>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="line-clamp-3 text-sm text-muted-foreground">
                    {author.bio || "Editorial contributor sharing practical research and tutorials."}
                  </p>
                  {author.latestPosts.length > 0 ? (
                    <div className="space-y-1.5 border-t border-border/60 pt-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Recent Articles
                      </p>
                      {author.latestPosts.map((p) => (
                        <Link
                          key={p.id}
                          href={`/posts/${p.slug}`}
                          className="block truncate text-xs font-medium text-foreground hover:text-primary hover:underline"
                        >
                          {p.title}
                        </Link>
                      ))}
                    </div>
                  ) : null}
                  <Link
                    href={`/authors/${author.id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                  >
                    View profile
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <ConversionCtaBanner variant="mid-page" siteName={shell.siteName} />
    </div>
  );
}
