import Link from "next/link";
import { SettingsManager } from "@/components/admin/settings-manager";
import { hasPermission } from "@/lib/auth/rbac";
import { getCurrentAuthContext } from "@/services/auth.service";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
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
    <div className="mx-auto max-w-5xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Site, Theme &amp; Navigation Settings</h1>
        <p className="text-sm text-muted-foreground">
          Manage public website branding, colors, and header/footer navigation menus.
        </p>
      </div>
      <SettingsManager />
    </div>
  );
}
