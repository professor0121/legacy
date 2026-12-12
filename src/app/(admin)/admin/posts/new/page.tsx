import Link from "next/link";
import { PostEditor } from "@/components/admin/post-editor";
import { hasPermission } from "@/lib/auth/rbac";
import { categoriesRepository, tagsRepository } from "@/repositories/taxonomy.repository";
import { getCurrentAuthContext } from "@/services/auth.service";

export const dynamic = "force-dynamic";

export default async function NewPostPage() {
  const ctx = await getCurrentAuthContext();
  if (!ctx || !hasPermission(ctx, "posts", "create")) {
    return (
      <div className="mx-auto max-w-xl rounded-lg border border-border bg-card p-6">
        <h1 className="text-lg font-semibold">Permission Required</h1>
        <Link href="/admin/posts" className="mt-4 inline-block text-sm underline">
          Back to Posts
        </Link>
      </div>
    );
  }

  const [categories, tags] = await Promise.all([
    categoriesRepository.listAll({ bypassCache: true }),
    tagsRepository.listAll({ bypassCache: true }),
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Create New Post</h1>
      <PostEditor
        mode="create"
        categories={categories}
        tags={tags}
        canPublish={hasPermission(ctx, "posts", "publish")}
      />
    </div>
  );
}
