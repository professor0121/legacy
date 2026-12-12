import Link from "next/link";
import { RolesManager } from "@/components/admin/roles-manager";
import { hasPermission } from "@/lib/auth/rbac";
import { getCurrentAuthContext } from "@/services/auth.service";

export const dynamic = "force-dynamic";

export default async function AdminRolesPage() {
  const ctx = await getCurrentAuthContext();

  if (!ctx || !hasPermission(ctx, "users", "view")) {
    return (
      <div className="mx-auto max-w-xl rounded-lg border border-border bg-card p-6">
        <h1 className="text-lg font-semibold">Permission Required</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          You do not have permission to view or edit RBAC roles.
        </p>
        <Link href="/admin" className="mt-4 inline-block text-sm underline">
          Back to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Roles &amp; Permissions</h1>
        <p className="text-sm text-muted-foreground">
          Configure collection-level, operation-level, and ownership-based RBAC policies.
        </p>
      </div>
      <RolesManager />
    </div>
  );
}
