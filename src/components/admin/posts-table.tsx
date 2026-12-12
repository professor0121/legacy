"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Clock, Copy, Edit, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { DataTable } from "@/components/admin/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { PostRecord } from "@/schemas/post.schema";

async function fetchPosts() {
  const res = await fetch("/api/admin/posts", { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to fetch posts");
  return (await res.json()) as { posts: PostRecord[] };
}

export function PostsTable({ canPublish }: { canPublish: boolean }) {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-posts"],
    queryFn: fetchPosts,
  });

  const bulkMutation = useMutation({
    mutationFn: async (input: { ids: string[]; action: "publish" | "draft" | "archive" | "delete" }) => {
      const res = await fetch("/api/admin/posts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error ?? "Bulk operation failed");
      }
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-posts"] });
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/posts/${id}/duplicate`, { method: "POST" });
      if (!res.ok) throw new Error("Duplicate failed");
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-posts"] });
    },
  });

  const publishDueMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/admin/posts/publish-scheduled", { method: "POST" });
      if (!res.ok) throw new Error("Failed to process scheduled posts");
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-posts"] });
    },
  });

  const filteredPosts = useMemo(() => {
    const items = data?.posts ?? [];
    if (statusFilter === "all") return items;
    return items.filter((p) => p.status === statusFilter);
  }, [data?.posts, statusFilter]);

  const columns: ColumnDef<PostRecord, unknown>[] = useMemo(
    () => [
      {
        accessorKey: "title",
        header: "Title",
        cell: ({ row }) => (
          <div>
            <Link
              href={`/admin/posts/${row.original.id}`}
              className="font-medium hover:underline"
            >
              {row.original.title}
            </Link>
            <div className="font-mono text-[11px] text-muted-foreground">
              /{row.original.slug}
            </div>
          </div>
        ),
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
        accessorKey: "visibility",
        header: "Visibility",
      },
      {
        accessorKey: "readingTime",
        header: "Read Time",
        cell: ({ row }) => <span>{row.original.readingTime} min</span>,
      },
      {
        accessorKey: "updatedAt",
        header: "Updated",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {new Date(row.original.updatedAt).toLocaleDateString()}
          </span>
        ),
      },
      {
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            <Link
              href={`/admin/posts/${row.original.id}`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-accent"
              title="Edit post"
            >
              <Edit className="h-4 w-4" />
            </Link>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title="Duplicate post"
              onClick={() => duplicateMutation.mutate(row.original.id)}
            >
              <Copy className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title="Delete post"
              onClick={() => {
                if (window.confirm(`Delete "${row.original.title}"?`)) {
                  bulkMutation.mutate({ ids: [row.original.id], action: "delete" });
                }
              }}
            >
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </div>
        ),
      },
    ],
    [bulkMutation, duplicateMutation]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Posts</h1>
          <p className="text-sm text-muted-foreground">
            Manage blog posts stored in Google Sheets with canonical Google Docs bodies.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canPublish ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={publishDueMutation.isPending}
              onClick={() => publishDueMutation.mutate()}
            >
              <Clock className="h-4 w-4" />
              Run Scheduled Publish
            </Button>
          ) : null}
          <Link
            href="/admin/posts/new"
            className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
            New Post
          </Link>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filteredPosts}
        searchPlaceholder="Search posts..."
        isLoading={isLoading}
        errorMessage={error instanceof Error ? error.message : null}
        emptyMessage="No posts yet. Create your first post."
        exportFilename="posts-export.csv"
        toolbarExtra={
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="all">All Statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="scheduled">Scheduled</option>
            <option value="archived">Archived</option>
          </select>
        }
        bulkActions={[
          ...(canPublish
            ? [
                {
                  label: "Publish",
                  onAction: async (rows: PostRecord[]) => {
                    await bulkMutation.mutateAsync({
                      ids: rows.map((r) => r.id),
                      action: "publish",
                    });
                  },
                },
              ]
            : []),
          {
            label: "Move to Draft",
            onAction: async (rows: PostRecord[]) => {
              await bulkMutation.mutateAsync({
                ids: rows.map((r) => r.id),
                action: "draft",
              });
            },
          },
          {
            label: "Delete Selected",
            variant: "destructive",
            onAction: async (rows: PostRecord[]) => {
              if (window.confirm(`Delete ${rows.length} selected post(s)?`)) {
                await bulkMutation.mutateAsync({
                  ids: rows.map((r) => r.id),
                  action: "delete",
                });
              }
            },
          },
        ]}
      />
    </div>
  );
}
