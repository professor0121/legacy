"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, Check, Inbox, Mail, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ContactInquiryRecord } from "@/services/inquiries.service";

export function InquiriesManager() {
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-inquiries"],
    queryFn: async () => {
      const res = await fetch("/api/admin/inquiries", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load contact inquiries");
      return (await res.json()) as {
        inquiries: ContactInquiryRecord[];
        unreadCount: number;
      };
    },
  });

  const statusMutation = useMutation({
    mutationFn: async (payload: { id: string; status: "new" | "read" | "archived" }) => {
      const res = await fetch("/api/admin/inquiries", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to update message status");
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["admin-inquiries"] }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch("/api/admin/inquiries", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!res.ok) throw new Error("Failed to delete message");
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["admin-inquiries"] }),
  });

  const inquiries = data?.inquiries ?? [];

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <Inbox className="h-4 w-4" />
            Submitted Contact Messages &amp; Subscribers ({inquiries.length})
          </CardTitle>
          <CardDescription>
            Messages submitted via the public Contact form and newsletter CTAs.
          </CardDescription>
        </div>
        {(data?.unreadCount ?? 0) > 0 ? (
          <Badge variant="default">{data?.unreadCount} new</Badge>
        ) : null}
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="py-6 text-sm text-muted-foreground">Loading messages...</p>
        ) : error ? (
          <p className="py-6 text-sm text-destructive">
            {error instanceof Error ? error.message : "Unable to load messages."}
          </p>
        ) : inquiries.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No contact form submissions yet.
          </p>
        ) : (
          <div className="space-y-3">
            {inquiries.map((item) => (
              <div
                key={item.id}
                className={`rounded-lg border p-4 text-sm ${
                  item.status === "new"
                    ? "border-primary/40 bg-primary/5"
                    : "border-border bg-card"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{item.subject}</span>
                      <Badge
                        variant={
                          item.status === "new"
                            ? "default"
                            : item.status === "read"
                              ? "secondary"
                              : "outline"
                        }
                      >
                        {item.status}
                      </Badge>
                    </div>
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Mail className="h-3.5 w-3.5" />
                      <span className="font-medium text-foreground">{item.name}</span>
                      <span>&lt;{item.email}&gt;</span>
                      <span>· {new Date(item.createdAt).toLocaleString()}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {item.status !== "read" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => statusMutation.mutate({ id: item.id, status: "read" })}
                        title="Mark as read"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Mark Read
                      </Button>
                    ) : null}
                    {item.status !== "archived" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => statusMutation.mutate({ id: item.id, status: "archived" })}
                        title="Archive"
                      >
                        <Archive className="h-3.5 w-3.5" />
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => deleteMutation.mutate(item.id)}
                      title="Delete message"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
                </div>
                <p className="mt-3 whitespace-pre-wrap rounded-md border border-border/60 bg-background/80 p-3 text-xs leading-relaxed">
                  {item.message}
                </p>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
