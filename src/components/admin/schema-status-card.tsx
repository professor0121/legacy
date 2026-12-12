"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, AlertTriangle, RefreshCw, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { REQUIRED_SHEET_TABS, WORKBOOK_SCHEMA_VERSION } from "@/lib/google/workspace.config";

interface SchemaApiResponse {
  configured: boolean;
  missingKeys?: string[];
  error?: string;
  validation?: {
    valid: boolean;
    schemaVersion: string;
    missingTabs: string[];
    tabIssues: Array<{ tab: string; issueType: string; details: string[] }>;
    checkedTabs: number;
  };
  integrity?: {
    healthy: boolean;
    issueCount: number;
    issues: Array<{ severity: string; code: string; entityType: string; message: string }>;
    counts: {
      posts: number;
      pages: number;
      categories: number;
      tags: number;
      media: number;
      users: number;
    };
  };
  cache: {
    size: number;
    maxEntries: number;
    hits: number;
    misses: number;
  };
}

async function fetchSchemaStatus(): Promise<SchemaApiResponse> {
  const res = await fetch("/api/admin/schema", { cache: "no-store" });
  return (await res.json()) as SchemaApiResponse;
}

export function SchemaStatusCard() {
  const queryClient = useQueryClient();
  const { data, isFetching, refetch } = useQuery({
    queryKey: ["admin-schema-status"],
    queryFn: fetchSchemaStatus,
  });

  const migrateMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/admin/schema/migrate", { method: "POST" });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error || "Migration failed");
      }
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-schema-status"] });
    },
  });

  const validation = data?.validation;
  const integrity = data?.integrity;

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <CardTitle>Workbook Schema (v{WORKBOOK_SCHEMA_VERSION}) &amp; Integrity</CardTitle>
            {validation ? (
              <Badge variant={validation.valid ? "success" : "warning"}>
                {validation.valid ? "Schema Valid" : "Needs Migration"}
              </Badge>
            ) : (
              <Badge variant="secondary">Pending</Badge>
            )}
          </div>
          <CardDescription className="mt-1">
            Validates all {REQUIRED_SHEET_TABS.length} Google Sheets tabs, header columns,
            referential integrity, and bounded public cache metrics.
          </CardDescription>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
            disabled={isFetching}
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
            Validate
          </Button>
          {data?.configured && validation && !validation.valid ? (
            <Button
              type="button"
              size="sm"
              onClick={() => migrateMutation.mutate()}
              disabled={migrateMutation.isPending}
            >
              <Wrench className="h-4 w-4" />
              {migrateMutation.isPending ? "Migrating..." : "Sync Schema"}
            </Button>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {data?.error ? (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            {data.error}
          </div>
        ) : null}

        {integrity ? (
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {Object.entries(integrity.counts).map(([label, count]) => (
              <div key={label} className="rounded-lg border border-border bg-background p-3">
                <p className="text-xs capitalize text-muted-foreground">{label}</p>
                <p className="mt-1 text-xl font-semibold">{count}</p>
              </div>
            ))}
          </div>
        ) : null}

        {validation ? (
          <div className="flex flex-wrap gap-2">
            {REQUIRED_SHEET_TABS.map((tab) => {
              const hasIssue = validation.tabIssues.some((i) => i.tab === tab);
              return (
                <span
                  key={tab}
                  className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-mono text-xs ${
                    hasIssue
                      ? "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                      : "border-border bg-muted/60"
                  }`}
                >
                  {hasIssue ? (
                    <AlertTriangle className="h-3 w-3 text-amber-600" />
                  ) : (
                    <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                  )}
                  {tab}
                </span>
              );
            })}
          </div>
        ) : null}

        {data?.cache ? (
          <p className="text-xs text-muted-foreground">
            Bounded public cache: {data.cache.size}/{data.cache.maxEntries} entries ·{" "}
            {data.cache.hits} hits · {data.cache.misses} misses
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
