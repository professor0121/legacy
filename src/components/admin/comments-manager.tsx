"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ShieldAlert, Trash2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface EnrichedComment {
  id: string;
  postId: string;
  postTitle: string;
  guestName: string;
  guestEmail: string;
  body: string;
  status: "pending" | "approved" | "spam" | "rejected";
  createdAt: string;
  version: number;
}

export function CommentsManager() {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-comments"],
    queryFn: async () => {
      const res = await fetch("/api/admin/comments", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to fetch comments");
      return (await res.json()) as { comments: EnrichedComment[] };
    },
  });

  const moderateMutation = useMutation({
    mutationFn: async (input: {
      id: string;
      status: "approved" | "rejected" | "spam";
      expectedVersion: number;
    }) => {
      const res = await fetch(`/api/admin/comments/${input.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: input.status, expectedVersion: input.expectedVersion }),
      });
      if (!res.ok) throw new Error("Failed to update comment");
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-comments"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/comments/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-comments"] });
    },
  });

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading comments...</p>;
  if (error) {
    return (
      <p className="text-sm text-destructive">
        {error instanceof Error ? error.message : "Failed to load comments"}
      </p>
    );
  }

  const comments = data?.comments ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Comments Moderation ({comments.length})</CardTitle>
      </CardHeader>
      <CardContent>
        {comments.length === 0 ? (
          <p className="py-6 text-sm text-muted-foreground">No comments submitted yet.</p>
        ) : (
          <div className="space-y-3">
            {comments.map((comment) => (
              <div key={comment.id} className="rounded-lg border border-border p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold">{comment.guestName || "Member"}</span>{" "}
                    <span className="text-xs text-muted-foreground">
                      ({comment.guestEmail || "registered"}) on{" "}
                      <span className="font-medium text-foreground">{comment.postTitle}</span>
                    </span>
                  </div>
                  <Badge
                    variant={
                      comment.status === "approved"
                        ? "success"
                        : comment.status === "pending"
                          ? "warning"
                          : "destructive"
                    }
                  >
                    {comment.status}
                  </Badge>
                </div>
                <p className="mt-2 text-sm whitespace-pre-wrap">{comment.body}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      moderateMutation.mutate({
                        id: comment.id,
                        status: "approved",
                        expectedVersion: comment.version,
                      })
                    }
                  >
                    <Check className="h-3.5 w-3.5" />
                    Approve
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      moderateMutation.mutate({
                        id: comment.id,
                        status: "rejected",
                        expectedVersion: comment.version,
                      })
                    }
                  >
                    <X className="h-3.5 w-3.5" />
                    Reject
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      moderateMutation.mutate({
                        id: comment.id,
                        status: "spam",
                        expectedVersion: comment.version,
                      })
                    }
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Spam
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => deleteMutation.mutate(comment.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
