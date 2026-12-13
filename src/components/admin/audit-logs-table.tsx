"use client";

import { useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { useMemo } from "react";
import { DataTable } from "@/components/admin/data-table";
import { Badge } from "@/components/ui/badge";
import type { AuditLogRecord } from "@/schemas/operations.schema";

export function AuditLogsTable() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-audit-logs"],
    queryFn: async () => {
      const res = await fetch("/api/admin/audit-logs", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load audit logs");
      return (await res.json()) as { logs: AuditLogRecord[] };
    },
  });

  const columns: ColumnDef<AuditLogRecord, unknown>[] = useMemo(
    () => [
      {
        accessorKey: "action",
        header: "Action",
        cell: ({ row }) => <Badge variant="outline">{row.original.action}</Badge>,
      },
      {
        accessorKey: "entityType",
        header: "Entity",
      },
      {
        accessorKey: "actorUserId",
        header: "Actor",
        cell: ({ row }) => (
          <span className="font-mono text-xs">{row.original.actorUserId}</span>
        ),
      },
      {
        accessorKey: "summary",
        header: "Summary",
      },
      {
        accessorKey: "createdAt",
        header: "Timestamp",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {new Date(row.original.createdAt).toLocaleString()}
          </span>
        ),
      },
    ],
    []
  );

  return (
    <DataTable
      columns={columns}
      data={data?.logs ?? []}
      searchPlaceholder="Filter audit events..."
      isLoading={isLoading}
      errorMessage={error instanceof Error ? error.message : null}
      emptyMessage="No audit log entries recorded."
      exportFilename="audit-logs-export.csv"
    />
  );
}
