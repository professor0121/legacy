import Link from "next/link";
import { PostsTable } from "@/components/admin/posts-table";
import { hasPermission } from "@/lib/auth/rbac";
import { getCurrentAuthContext } from "@/services/auth.service";

export const dynamic = "force-dynamic";

export default async function AdminPostsPage() {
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

  return (
    <div className="mx-auto max-w-6xl">
      <PostsTable canPublish={hasPermission(ctx, "posts", "publish")} />
    </div>
  );
}
