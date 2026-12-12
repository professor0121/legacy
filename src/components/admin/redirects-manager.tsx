"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Plus, Power, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { DataTable } from "@/components/admin/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { RedirectRecord } from "@/schemas/operations.schema";

export function RedirectsManager() {
  const queryClient = useQueryClient();
  const [sourcePath, setSourcePath] = useState("");
  const [destinationUrl, setDestinationUrl] = useState("");
  const [statusCode, setStatusCode] = useState<301 | 302 | 307 | 308 | 410>(301);
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-redirects"],
    queryFn: async () => {
      const res = await fetch("/api/admin/redirects", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load redirects");
      return (await res.json()) as { redirects: RedirectRecord[] };
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/admin/redirects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourcePath,
          destinationUrl: statusCode === 410 ? "" : destinationUrl,
          statusCode,
          isActive: true,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to create redirect");
    },
    onSuccess: () => {
      setSourcePath("");
      setDestinationUrl("");
      setFeedback("Redirect rule saved.");
      void queryClient.invalidateQueries({ queryKey: ["admin-redirects"] });
    },
    onError: (err) => setFeedback(err instanceof Error ? err.message : "Error"),
  });

  const toggleMutation = useMutation({
    mutationFn: async (rule: RedirectRecord) => {
      const res = await fetch(`/api/admin/redirects/${rule.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isActive: !rule.isActive,
          expectedVersion: rule.version,
        }),
      });
      if (!res.ok) throw new Error("Failed to update redirect");
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-redirects"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/redirects/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete redirect");
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-redirects"] });
    },
  });

  const columns: ColumnDef<RedirectRecord, unknown>[] = useMemo(
    () => [
      {
        accessorKey: "sourcePath",
        header: "Source Path",
        cell: ({ row }) => <span className="font-mono text-xs">{row.original.sourcePath}</span>,
      },
      {
        accessorKey: "destinationUrl",
        header: "Destination",
        cell: ({ row }) => (
          <span className="font-mono text-xs">
            {row.original.statusCode === 410 ? "(410 Gone)" : row.original.destinationUrl}
          </span>
        ),
      },
      {
        accessorKey: "statusCode",
        header: "Status",
        cell: ({ row }) => <Badge variant="outline">{row.original.statusCode}</Badge>,
      },
      {
        accessorKey: "isActive",
        header: "State",
        cell: ({ row }) => (
          <Badge variant={row.original.isActive ? "success" : "secondary"}>
            {row.original.isActive ? "Active" : "Disabled"}
          </Badge>
        ),
      },
      {
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            <Button
              type="button"
              size="icon"
              variant="ghost"
              title="Toggle active"
              onClick={() => toggleMutation.mutate(row.original)}
            >
              <Power className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              title="Delete rule"
              onClick={() => deleteMutation.mutate(row.original.id)}
            >
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </div>
        ),
      },
    ],
    [deleteMutation, toggleMutation]
  );

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add URL Redirect / 410 Gone Rule</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-3 sm:grid-cols-4"
            onSubmit={(e) => {
              e.preventDefault();
              setFeedback(null);
              createMutation.mutate();
            }}
          >
            <input
              type="text"
              required
              placeholder="/old-slug"
              value={sourcePath}
              onChange={(e) => setSourcePath(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 font-mono text-xs"
            />
            <input
              type="text"
              required={statusCode !== 410}
              disabled={statusCode === 410}
              placeholder={statusCode === 410 ? "N/A for 410 Gone" : "/posts/new-slug"}
              value={destinationUrl}
              onChange={(e) => setDestinationUrl(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 font-mono text-xs"
            />
            <select
              value={statusCode}
              onChange={(e) => setStatusCode(Number(e.target.value) as typeof statusCode)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value={301}>301 Permanent</option>
              <option value={302}>302 Temporary</option>
              <option value={307}>307 Temp Preserve</option>
              <option value={308}>308 Perm Preserve</option>
              <option value={410}>410 Gone</option>
            </select>
            <Button type="submit" disabled={createMutation.isPending}>
              <Plus className="h-4 w-4" />
              Add Rule
            </Button>
          </form>
          {feedback ? <p className="mt-2 text-xs text-muted-foreground">{feedback}</p> : null}
        </CardContent>
      </Card>

      <DataTable
        columns={columns}
        data={data?.redirects ?? []}
        searchPlaceholder="Search redirects..."
        isLoading={isLoading}
        errorMessage={error instanceof Error ? error.message : null}
        emptyMessage="No redirect rules configured."
        exportFilename="redirects-export.csv"
      />
    </div>
  );
}
