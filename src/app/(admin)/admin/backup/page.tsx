import Link from "next/link";
import { BackupManager } from "@/components/admin/backup-manager";
import { hasPermission } from "@/lib/auth/rbac";
import { getCurrentAuthContext } from "@/services/auth.service";

export const dynamic = "force-dynamic";

export default async function AdminBackupPage() {
  const ctx = await getCurrentAuthContext();
  if (!ctx || !hasPermission(ctx, "settings", "view")) {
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
        <h1 className="text-2xl font-bold tracking-tight">Backup &amp; Maintenance</h1>
        <p className="text-sm text-muted-foreground">
          Export full Google Sheets snapshots to Drive, run referential integrity checks, and manage
          caches.
        </p>
      </div>
      <BackupManager />
    </div>
  );
}
