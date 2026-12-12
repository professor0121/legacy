"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { DataTable } from "@/components/admin/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface TaxonomyItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  parentCategoryId?: string;
  status: "active" | "archived";
  version: number;
}

export function TaxonomyManager({ kind }: { kind: "categories" | "tags" }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [parentCategoryId, setParentCategoryId] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const endpoint = kind === "categories" ? "/api/admin/categories" : "/api/admin/tags";

  const { data, isLoading, error } = useQuery({
    queryKey: [`admin-${kind}`],
    queryFn: async () => {
      const res = await fetch(endpoint, { cache: "no-store" });
      if (!res.ok) throw new Error(`Failed to fetch ${kind}`);
      const json = (await res.json()) as Record<string, TaxonomyItem[]>;
      return json[kind] ?? [];
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          slug: slug || undefined,
          description,
          ...(kind === "categories" && parentCategoryId ? { parentCategoryId } : {}),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Create failed");
      return json;
    },
    onSuccess: () => {
      setName("");
      setSlug("");
      setDescription("");
      setParentCategoryId("");
      setFeedback(`${kind === "categories" ? "Category" : "Tag"} created.`);
      void queryClient.invalidateQueries({ queryKey: [`admin-${kind}`] });
    },
    onError: (err) => setFeedback(err instanceof Error ? err.message : "Error"),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`${endpoint}/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [`admin-${kind}`] });
    },
  });

  const columns: ColumnDef<TaxonomyItem, unknown>[] = useMemo(
    () => [
      { accessorKey: "name", header: "Name" },
      {
        accessorKey: "slug",
        header: "Slug",
        cell: ({ row }) => <span className="font-mono text-xs">{row.original.slug}</span>,
      },
      { accessorKey: "description", header: "Description" },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <Badge variant="secondary">{row.original.status}</Badge>,
      },
      {
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: ({ row }) => (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => {
              if (window.confirm(`Delete "${row.original.name}"?`)) {
                deleteMutation.mutate(row.original.id);
              }
            }}
          >
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        ),
      },
    ],
    [deleteMutation]
  );

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Add {kind === "categories" ? "Category" : "Tag"}
          </CardTitle>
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
              placeholder="Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            />
            <input
              type="text"
              placeholder="Slug (optional)"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            />
            <input
              type="text"
              placeholder="Description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            />
            {kind === "categories" ? (
              <select
                value={parentCategoryId}
                onChange={(e) => setParentCategoryId(e.target.value)}
                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">No parent category</option>
                {(data ?? []).map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            ) : null}
            <Button type="submit" disabled={createMutation.isPending}>
              <Plus className="h-4 w-4" />
              Create
            </Button>
          </form>
          {feedback ? <p className="mt-2 text-xs text-muted-foreground">{feedback}</p> : null}
        </CardContent>
      </Card>

      <DataTable
        columns={columns}
        data={data ?? []}
        searchPlaceholder={`Search ${kind}...`}
        isLoading={isLoading}
        errorMessage={error instanceof Error ? error.message : null}
        emptyMessage={`No ${kind} created yet.`}
        exportFilename={`${kind}-export.csv`}
      />
    </div>
  );
}
