"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Edit, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { DataTable } from "@/components/admin/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { PageRecord } from "@/schemas/page.schema";

async function fetchPages() {
  const res = await fetch("/api/admin/pages", { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to load pages");
  return (await res.json()) as { pages: PageRecord[] };
}

export function PagesManager() {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [template, setTemplate] = useState("default");
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-pages"],
    queryFn: fetchPages,
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/admin/pages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, template, status: "draft" }),
      });
      const json = (await res.json()) as { page?: PageRecord; error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to create page");
      return json.page;
    },
    onSuccess: () => {
      setTitle("");
      setFeedback("Page created with linked Google Doc.");
      void queryClient.invalidateQueries({ queryKey: ["admin-pages"] });
    },
    onError: (err) => setFeedback(err instanceof Error ? err.message : "Error creating page"),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/pages/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-pages"] });
    },
  });

  const columns: ColumnDef<PageRecord, unknown>[] = useMemo(
    () => [
      {
        accessorKey: "title",
        header: "Title",
        cell: ({ row }) => (
          <div>
            <Link href={`/admin/pages/${row.original.id}`} className="font-medium hover:underline">
              {row.original.title}
            </Link>
            <div className="font-mono text-[11px] text-muted-foreground">
              /pages/{row.original.slug}
            </div>
          </div>
        ),
      },
      {
        accessorKey: "template",
        header: "Template",
      },
      {
        accessorKey: "menuOrder",
        header: "Order",
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => (
          <Badge variant={row.original.status === "published" ? "success" : "secondary"}>
            {row.original.status}
          </Badge>
        ),
      },
      {
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            <Link
              href={`/admin/pages/${row.original.id}`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-accent"
            >
              <Edit className="h-4 w-4" />
            </Link>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => {
                if (window.confirm(`Delete page "${row.original.title}"?`)) {
                  deleteMutation.mutate(row.original.id);
                }
              }}
            >
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </div>
        ),
      },
    ],
    [deleteMutation]
  );

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Create Static Page</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-3 sm:grid-cols-3"
            onSubmit={(e) => {
              e.preventDefault();
              setFeedback(null);
              createMutation.mutate();
            }}
          >
            <input
              type="text"
              required
              placeholder="Page title (e.g. About, Contact, Privacy Policy)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            />
            <select
              value={template}
              onChange={(e) => setTemplate(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="default">Default Template</option>
              <option value="landing">Landing Template</option>
              <option value="legal">Legal Template</option>
              <option value="contact">Contact Template</option>
            </select>
            <Button type="submit" disabled={createMutation.isPending}>
              <Plus className="h-4 w-4" />
              {createMutation.isPending ? "Creating..." : "Create Page"}
            </Button>
          </form>
          {feedback ? <p className="mt-2 text-xs text-muted-foreground">{feedback}</p> : null}
        </CardContent>
      </Card>

      <DataTable
        columns={columns}
        data={data?.pages ?? []}
        searchPlaceholder="Search pages..."
        isLoading={isLoading}
        errorMessage={error instanceof Error ? error.message : null}
        emptyMessage="No static pages created yet."
        exportFilename="pages-export.csv"
      />
    </div>
  );
}
