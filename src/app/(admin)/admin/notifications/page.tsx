import { NotificationsManager } from "@/components/admin/notifications-manager";

export const dynamic = "force-dynamic";

export default function AdminNotificationsPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Notifications</h1>
        <p className="text-sm text-muted-foreground">
          Manage unread alerts, security notices, and email/in-app preferences.
        </p>
      </div>
      <NotificationsManager />
    </div>
  );
}
