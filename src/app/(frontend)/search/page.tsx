import { PostCard } from "@/components/blog/post-card";
import { listPublicPosts } from "@/services/public-content.service";

export const dynamic = "force-dynamic";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const params = await searchParams;
  const query = params.q?.trim() ?? "";
  const results = query ? await listPublicPosts({ query, pageSize: 24 }) : null;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight">Search</h1>
      <form action="/search" method="GET" className="flex max-w-lg gap-2">
        <input
          type="search"
          name="q"
          defaultValue={query}
          placeholder="Search published articles..."
          className="h-10 flex-1 rounded-md border border-input bg-background px-3 text-sm"
        />
        <button
          type="submit"
          className="h-10 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground"
        >
          Search
        </button>
      </form>

      {!query ? (
        <p className="text-sm text-muted-foreground">Enter a keyword above to search articles.</p>
      ) : results && results.items.length === 0 ? (
        <p className="text-sm text-muted-foreground">No published articles matched &ldquo;{query}&rdquo;.</p>
      ) : results ? (
        <div className="space-y-4">
          <p className="text-xs text-muted-foreground">
            Found {results.total} result{results.total === 1 ? "" : "s"} for &ldquo;{query}&rdquo;
          </p>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {results.items.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
