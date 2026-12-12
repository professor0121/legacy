import Link from "next/link";
import { EmailSettingsManager } from "@/components/admin/email-settings-manager";
import { hasPermission } from "@/lib/auth/rbac";
import { getCurrentAuthContext } from "@/services/auth.service";

export const dynamic = "force-dynamic";

export default async function AdminEmailPage() {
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
        <h1 className="text-2xl font-bold tracking-tight">Email &amp; SMTP Settings</h1>
        <p className="text-sm text-muted-foreground">
          Configure outbound SMTP delivery for OTP verification, comment alerts, and workflow
          emails.
        </p>
      </div>
      <EmailSettingsManager />
    </div>
  );
}
