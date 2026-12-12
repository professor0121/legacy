import type { Metadata } from "next";
import Link from "next/link";
import { PostCard } from "@/components/blog/post-card";
import { Badge } from "@/components/ui/badge";
import { listPublicPosts } from "@/services/public-content.service";
import { getGlobalSeoConfig } from "@/services/seo.service";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; category?: string; tag?: string }>;
}): Promise<Metadata> {
  const params = await searchParams;
  const seo = await getGlobalSeoConfig();
  const baseUrl = seo.canonicalBaseUrl.replace(/\/$/, "");
  const pageNum = Number(params.page ?? "1") || 1;
  const canonical = pageNum > 1 ? `${baseUrl}/blog?page=${pageNum}` : `${baseUrl}/blog`;

  return {
    title: pageNum > 1 ? `Blog — Page ${pageNum}` : "Blog",
    description: seo.siteDescription,
    alternates: { canonical },
  };
}

export default async function BlogListingPage({
  searchParams,
}: {
  searchParams: Promise<{
    category?: string;
    tag?: string;
    q?: string;
    sort?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;
  const sort =
    params.sort === "popular" || params.sort === "title" ? params.sort : "latest";
  const page = Number(params.page ?? "1") || 1;

  const data = await listPublicPosts({
    categorySlug: params.category,
    tagSlug: params.tag,
    query: params.q,
    sort,
    page,
    pageSize: 9,
  });

  const buildPageHref = (nextPage: number) => {
    const sp = new URLSearchParams();
    if (params.category) sp.set("category", params.category);
    if (params.tag) sp.set("tag", params.tag);
    if (params.q) sp.set("q", params.q);
    if (sort !== "latest") sp.set("sort", sort);
    sp.set("page", String(nextPage));
    return `/blog?${sp.toString()}`;
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Blog</h1>
          <p className="text-sm text-muted-foreground">
            {data.total} published article{data.total === 1 ? "" : "s"}
          </p>
        </div>

        <form action="/blog" method="GET" className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            name="q"
            defaultValue={params.q ?? ""}
            placeholder="Filter by keyword..."
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          />
          <select
            name="sort"
            defaultValue={sort}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="latest">Latest</option>
            <option value="popular">Popular</option>
            <option value="title">Title (A–Z)</option>
          </select>
          <button
            type="submit"
            className="h-9 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
          >
            Apply
          </button>
        </form>
      </div>

      {data.categories.length > 0 || data.tags.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/blog">
            <Badge variant={!params.category && !params.tag ? "default" : "outline"}>All</Badge>
          </Link>
          {data.categories.map((cat) => (
            <Link key={cat.id} href={`/blog?category=${encodeURIComponent(cat.slug)}`}>
              <Badge variant={params.category === cat.slug ? "default" : "secondary"}>
                {cat.name}
              </Badge>
            </Link>
          ))}
          {data.tags.map((tag) => (
            <Link key={tag.id} href={`/blog?tag=${encodeURIComponent(tag.slug)}`}>
              <Badge variant={params.tag === tag.slug ? "default" : "outline"}>#{tag.name}</Badge>
            </Link>
          ))}
        </div>
      ) : null}

      {data.items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-12 text-center text-sm text-muted-foreground">
          No published posts match the current filter.
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {data.items.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      )}

      {data.totalPages > 1 ? (
        <div className="flex items-center justify-center gap-3 pt-4 text-sm">
          {data.page > 1 ? (
            <Link
              href={buildPageHref(data.page - 1)}
              className="rounded-md border border-input px-4 py-2 hover:bg-accent"
            >
              Previous
            </Link>
          ) : null}
          <span className="text-muted-foreground">
            Page {data.page} of {data.totalPages}
          </span>
          {data.page < data.totalPages ? (
            <Link
              href={buildPageHref(data.page + 1)}
              className="rounded-md border border-input px-4 py-2 hover:bg-accent"
            >
              Next
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
