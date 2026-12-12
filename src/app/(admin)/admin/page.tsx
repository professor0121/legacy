import { SchemaStatusCard } from "@/components/admin/schema-status-card";
import { WorkspaceHealthCard } from "@/components/admin/workspace-health-card";
import { checkGoogleWorkspaceHealth } from "@/services/google-workspace.service";

export const dynamic = "force-dynamic";

export default async function AdminFoundationPage() {
  const initialHealth = await checkGoogleWorkspaceHealth();

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          System Health &amp; Google Workspace Data Layer
        </h1>
        <p className="text-sm text-muted-foreground">
          Monitor Google Sheets, Docs, and Drive connectivity, workbook schema status, and
          referential integrity.
        </p>
      </div>

      <WorkspaceHealthCard initialData={initialHealth} />
      <SchemaStatusCard />
    </div>
  );
}
