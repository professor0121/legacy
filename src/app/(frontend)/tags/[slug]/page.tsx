import { notFound } from "next/navigation";
import { PostCard } from "@/components/blog/post-card";
import { listPublicPosts } from "@/services/public-content.service";

export const dynamic = "force-dynamic";

export default async function TagArchivePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await listPublicPosts({ tagSlug: slug, pageSize: 24 });
  const tag = data.tags.find((t) => t.slug === slug);
  if (!tag) notFound();

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">#{tag.name}</h1>
        {tag.description ? (
          <p className="max-w-2xl text-sm text-muted-foreground">{tag.description}</p>
        ) : null}
      </div>

      {data.items.length === 0 ? (
        <p className="text-sm text-muted-foreground">No published posts with this tag yet.</p>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {data.items.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      )}
    </div>
  );
}
