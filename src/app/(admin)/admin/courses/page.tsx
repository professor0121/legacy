import Link from "next/link";
import { CoursesManager } from "@/components/admin/courses-manager";
import { hasPermission } from "@/lib/auth/rbac";
import { categoriesRepository } from "@/repositories/taxonomy.repository";
import { getCurrentAuthContext } from "@/services/auth.service";

export const dynamic = "force-dynamic";

export default async function AdminCoursesPage() {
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

  const categories = await categoriesRepository.listAll().catch(() => []);

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Courses &amp; Curriculum</h1>
        <p className="text-sm text-muted-foreground">
          Create structured multi-module courses, lessons, video links, and linked guides.
        </p>
      </div>
      <CoursesManager
        categories={categories.filter((c) => c.status === "active")}
        canPublish={hasPermission(ctx, "posts", "publish")}
      />
    </div>
  );
}
