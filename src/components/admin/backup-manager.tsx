"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, Eraser, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface BackupApiResponse {
  backups: Array<{ id?: string; name?: string; createdTime?: string }>;
  cache: { size: number; maxEntries: number; hits: number; misses: number };
  recentJobs: Array<{ id: string; name: string; status: string; attempts: number; createdAt: string }>;
}

export function BackupManager() {
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-backup"],
    queryFn: async () => {
      const res = await fetch("/api/admin/backup", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load backup & maintenance status");
      return (await res.json()) as BackupApiResponse;
    },
  });

  const actionMutation = useMutation({
    mutationFn: async (action: "backup_to_drive" | "clear_cache" | "integrity_check") => {
      const res = await fetch("/api/admin/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = (await res.json()) as Record<string, unknown>;
      if (!res.ok) throw new Error(String(json.error ?? "Maintenance action failed"));
      return { action, json };
    },
    onSuccess: ({ action, json }) => {
      if (action === "backup_to_drive") {
        setFeedback(`Backup snapshot uploaded to Drive (fileId: ${String(json.backupFileId)}).`);
      } else if (action === "clear_cache") {
        setFeedback("Bounded public cache cleared.");
      } else {
        const integrity = json.integrity as { healthy?: boolean; issueCount?: number } | undefined;
        setFeedback(
          `Integrity check finished: ${integrity?.healthy ? "Healthy" : "Issues detected"} (${integrity?.issueCount ?? 0} issue(s)).`
        );
      }
      void queryClient.invalidateQueries({ queryKey: ["admin-backup"] });
    },
    onError: (err) => setFeedback(err instanceof Error ? err.message : "Action failed"),
  });

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading maintenance tools...</p>;
  if (error) {
    return (
      <p className="text-sm text-destructive">
        {error instanceof Error ? error.message : "Failed to load maintenance tools"}
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Maintenance &amp; Snapshot Actions</CardTitle>
          <CardDescription>
            Export all 21 Google Sheets tabs to Drive Backups/, verify referential integrity, or
            flush the bounded public cache.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button
            type="button"
            disabled={actionMutation.isPending}
            onClick={() => actionMutation.mutate("backup_to_drive")}
          >
            <Archive className="h-4 w-4" />
            Export Backup to Drive
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={actionMutation.isPending}
            onClick={() => actionMutation.mutate("integrity_check")}
          >
            <ShieldCheck className="h-4 w-4" />
            Run Integrity Check
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={actionMutation.isPending}
            onClick={() => actionMutation.mutate("clear_cache")}
          >
            <Eraser className="h-4 w-4" />
            Clear Public Cache ({data?.cache.size ?? 0}/{data?.cache.maxEntries ?? 500})
          </Button>
        </CardContent>
      </Card>

      {feedback ? (
        <div className="rounded-md border border-border bg-card px-4 py-2 text-xs text-muted-foreground">
          {feedback}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Drive Backup Archives</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {(data?.backups ?? []).length === 0 ? (
              <p className="text-muted-foreground">No backup archives exported yet.</p>
            ) : (
              data?.backups.map((file) => (
                <div
                  key={file.id}
                  className="flex items-center justify-between gap-2 rounded border border-border px-3 py-2"
                >
                  <span className="truncate font-mono">{file.name}</span>
                  <span className="text-muted-foreground">
                    {file.createdTime ? new Date(file.createdTime).toLocaleDateString() : ""}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Background Queue Jobs</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {(data?.recentJobs ?? []).length === 0 ? (
              <p className="text-muted-foreground">No background jobs executed in this process.</p>
            ) : (
              data?.recentJobs.map((job) => (
                <div
                  key={job.id}
                  className="flex items-center justify-between gap-2 rounded border border-border px-3 py-2"
                >
                  <span className="font-mono">{job.name}</span>
                  <Badge variant={job.status === "completed" ? "success" : "secondary"}>
                    {job.status} ({job.attempts})
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
