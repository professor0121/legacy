import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PostCard } from "@/components/blog/post-card";
import { Badge } from "@/components/ui/badge";
import { getPublicSiteShell, listPublicPosts } from "@/services/public-content.service";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [shell, blogData] = await Promise.all([
    getPublicSiteShell(),
    listPublicPosts({ pageSize: 6 }),
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-12 px-4 py-12 sm:px-6">
      <section className="space-y-4">
        <Badge variant="outline">{shell.tagline}</Badge>
        <h1 className="max-w-3xl text-3xl font-bold tracking-tight sm:text-5xl">
          {shell.siteName}
        </h1>
        <p className="max-w-2xl text-base text-muted-foreground sm:text-lg">
          Editorial stories, guides, and documentation managed in Google Sheets, authored in Google
          Docs, and delivered from Google Drive.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/blog"
            className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground shadow-xs hover:bg-primary/90"
          >
            Browse All Articles
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/admin"
            className="inline-flex h-10 items-center rounded-md border border-input bg-background px-5 text-sm font-medium shadow-xs hover:bg-accent"
          >
            Admin Dashboard
          </Link>
        </div>
      </section>

      {shell.categories.length > 0 ? (
        <section className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">Topics:</span>
          {shell.categories.map((cat) => (
            <Link key={cat.id} href={`/categories/${cat.slug}`}>
              <Badge variant="secondary">{cat.name}</Badge>
            </Link>
          ))}
        </section>
      ) : null}

      {blogData.featured.length > 0 ? (
        <section className="space-y-4">
          <h2 className="text-2xl font-bold tracking-tight">Featured Articles</h2>
          <div className="grid gap-6 md:grid-cols-3">
            {blogData.featured.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        </section>
      ) : null}

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold tracking-tight">Latest Articles</h2>
          <Link href="/blog" className="text-sm font-medium text-primary hover:underline">
            View all →
          </Link>
        </div>
        {blogData.items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
            No published posts yet. Sign in to{" "}
            <Link href="/admin/posts/new" className="font-medium text-foreground underline">
              Admin CMS
            </Link>{" "}
            to publish your first Google Docs article.
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {blogData.items.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
