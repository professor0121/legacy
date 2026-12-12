"use client";

import { useQuery } from "@tanstack/react-query";
import { RefreshCw, CheckCircle2, AlertTriangle, XCircle, Settings2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { GoogleWorkspaceHealthReport, ServiceCheckStatus } from "@/types/google-workspace";

async function fetchGoogleHealth(): Promise<GoogleWorkspaceHealthReport> {
  const res = await fetch("/api/health/google", { cache: "no-store" });
  const data = (await res.json()) as GoogleWorkspaceHealthReport;
  return data;
}

const STATUS_BADGE: Record<
  ServiceCheckStatus,
  { label: string; variant: "success" | "warning" | "destructive" | "secondary" }
> = {
  healthy: { label: "Healthy", variant: "success" },
  degraded: { label: "Degraded", variant: "warning" },
  unconfigured: { label: "Not Configured", variant: "secondary" },
  error: { label: "Error", variant: "destructive" },
};

function StatusIcon({ status }: { status: ServiceCheckStatus }) {
  if (status === "healthy") return <CheckCircle2 className="h-4 w-4 text-emerald-600" />;
  if (status === "degraded") return <AlertTriangle className="h-4 w-4 text-amber-600" />;
  if (status === "error") return <XCircle className="h-4 w-4 text-destructive" />;
  return <Settings2 className="h-4 w-4 text-muted-foreground" />;
}

export function WorkspaceHealthCard({
  initialData,
}: {
  initialData?: GoogleWorkspaceHealthReport;
}) {
  const { data, isFetching, isError, error, refetch } = useQuery({
    queryKey: ["google-workspace-health"],
    queryFn: fetchGoogleHealth,
    initialData,
  });

  const overall = data?.overallStatus ?? "unconfigured";
  const badge = STATUS_BADGE[overall];

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <CardTitle>Google Workspace Data Layer Health</CardTitle>
            <Badge variant={badge.variant}>{badge.label}</Badge>
          </div>
          <CardDescription className="mt-1">
            Live connectivity diagnostics for Google Auth, Sheets, Docs, and Drive APIs.
          </CardDescription>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void refetch()}
          disabled={isFetching}
        >
          <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
          {isFetching ? "Checking..." : "Re-check"}
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {isError ? (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            Failed to fetch health report: {error instanceof Error ? error.message : "Unknown error"}
          </div>
        ) : null}

        {data ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {Object.values(data.services).map((service) => {
                const svcBadge = STATUS_BADGE[service.status];
                return (
                  <div
                    key={service.service}
                    className="rounded-lg border border-border bg-background p-4"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 font-medium capitalize">
                        <StatusIcon status={service.status} />
                        <span>{service.service}</span>
                      </div>
                      <Badge variant={svcBadge.variant}>{svcBadge.label}</Badge>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">{service.message}</p>
                    <p className="mt-2 text-[11px] text-muted-foreground">
                      Latency: {service.latencyMs}ms
                    </p>
                  </div>
                );
              })}
            </div>

            {data.missingEnvKeys.length > 0 ? (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-sm">
                <p className="font-medium text-amber-800 dark:text-amber-300">
                  Missing configuration keys in <code>.env.local</code> ({data.authMode} mode):
                </p>
                <p className="mt-1 font-mono text-xs text-amber-900/90 dark:text-amber-200/90">
                  {data.missingEnvKeys.join(", ")}
                </p>
              </div>
            ) : null}
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}
