import Link from "next/link";
import { UsersManager } from "@/components/admin/users-manager";
import { hasPermission } from "@/lib/auth/rbac";
import { getCurrentAuthContext } from "@/services/auth.service";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const ctx = await getCurrentAuthContext();

  if (!ctx || !hasPermission(ctx, "users", "view")) {
    return (
      <div className="mx-auto max-w-xl rounded-lg border border-border bg-card p-6">
        <h1 className="text-lg font-semibold">Permission Required</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          You do not have permission to view or manage user accounts.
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
        <h1 className="text-2xl font-bold tracking-tight">Users Management</h1>
        <p className="text-sm text-muted-foreground">
          Manage authorized staff, assign RBAC roles, and revoke active sessions.
        </p>
      </div>
      <UsersManager currentUserId={ctx.user.id} />
    </div>
  );
}
