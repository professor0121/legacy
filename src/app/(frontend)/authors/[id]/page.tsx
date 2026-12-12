import { notFound } from "next/navigation";
import { PostCard } from "@/components/blog/post-card";
import { getPublicAuthorById, listPublicPosts } from "@/services/public-content.service";

export const dynamic = "force-dynamic";

export default async function AuthorProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [author, posts] = await Promise.all([
    getPublicAuthorById(id),
    listPublicPosts({ authorId: id, pageSize: 24 }),
  ]);

  if (!author) notFound();

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6">
      <div className="rounded-xl border border-border bg-card p-6">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">Author Profile</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">{author.displayName}</h1>
        {author.bio ? (
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{author.bio}</p>
        ) : null}
      </div>

      <section className="space-y-4">
        <h2 className="text-xl font-bold">Published Articles ({posts.total})</h2>
        {posts.items.length === 0 ? (
          <p className="text-sm text-muted-foreground">No published articles by this author yet.</p>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {posts.items.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
