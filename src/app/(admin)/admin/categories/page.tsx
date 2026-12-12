import Link from "next/link";
import { TaxonomyManager } from "@/components/admin/taxonomy-manager";
import { hasPermission } from "@/lib/auth/rbac";
import { getCurrentAuthContext } from "@/services/auth.service";

export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage() {
  const ctx = await getCurrentAuthContext();
  if (!ctx || !hasPermission(ctx, "categories", "view")) {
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
    <div className="mx-auto max-w-6xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Categories</h1>
        <p className="text-sm text-muted-foreground">Organize posts with nested categories.</p>
      </div>
      <TaxonomyManager kind="categories" />
    </div>
  );
}
