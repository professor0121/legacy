import Link from "next/link";
import { notFound } from "next/navigation";
import { PostEditor } from "@/components/admin/post-editor";
import { hasPermission } from "@/lib/auth/rbac";
import { postsRepository } from "@/repositories/posts.repository";
import { categoriesRepository, tagsRepository } from "@/repositories/taxonomy.repository";
import { getCurrentAuthContext } from "@/services/auth.service";
import { readContentDocument } from "@/services/docs-content.service";

export const dynamic = "force-dynamic";

export default async function EditPostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await getCurrentAuthContext();
  if (!ctx || !hasPermission(ctx, "posts", "view")) {
    return (
      <div className="mx-auto max-w-xl rounded-lg border border-border bg-card p-6">
        <h1 className="text-lg font-semibold">Permission Required</h1>
        <Link href="/admin" className="mt-4 inline-block text-sm underline">
          Back to Dashboard
        </Link>
      </div>
    );
  }

  const { id } = await params;
  const post = await postsRepository.findByKey(id, { bypassCache: true });
  if (!post) notFound();

  const [doc, categories, tags] = await Promise.all([
    readContentDocument(post.contentDocId),
    categoriesRepository.listAll({ bypassCache: true }),
    tagsRepository.listAll({ bypassCache: true }),
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Edit Post</h1>
        <Link href="/admin/posts" className="text-sm text-muted-foreground hover:underline">
          ← All Posts
        </Link>
      </div>
      <PostEditor
        mode="edit"
        initialPost={post}
        initialContent={doc.document}
        categories={categories}
        tags={tags}
        canPublish={hasPermission(ctx, "posts", "publish")}
      />
    </div>
  );
}
