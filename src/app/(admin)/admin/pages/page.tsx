import Link from "next/link";
import { PagesManager } from "@/components/admin/pages-manager";
import { hasPermission } from "@/lib/auth/rbac";
import { getCurrentAuthContext } from "@/services/auth.service";

export const dynamic = "force-dynamic";

export default async function AdminPagesRoute() {
  const ctx = await getCurrentAuthContext();
  if (!ctx || !hasPermission(ctx, "pages", "view")) {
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
        <h1 className="text-2xl font-bold tracking-tight">Pages</h1>
        <p className="text-sm text-muted-foreground">
          Manage static &amp; hierarchical pages backed by Google Sheets and Google Docs.
        </p>
      </div>
      <PagesManager />
    </div>
  );
}
