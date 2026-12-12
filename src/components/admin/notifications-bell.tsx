"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";

interface NotificationDto {
  id: string;
  type: string;
  title: string;
  message: string;
  targetUrl: string;
  isRead: boolean;
  createdAt: string;
}

export function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();

  const { data } = useQuery({
    queryKey: ["admin-notifications"],
    queryFn: async () => {
      const res = await fetch("/api/admin/notifications", { cache: "no-store" });
      if (!res.ok) return { notifications: [], unreadCount: 0 };
      return (await res.json()) as {
        notifications: NotificationDto[];
        unreadCount: number;
      };
    },
    refetchInterval: 60_000,
  });

  const markAllMutation = useMutation({
    mutationFn: async () => {
      await fetch("/api/admin/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAllRead: true }),
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-notifications"] });
    },
  });

  const unreadCount = data?.unreadCount ?? 0;
  const items = (data?.notifications ?? []).slice(0, 6);

  return (
    <div className="relative">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Notifications"
        onClick={() => setOpen((p) => !p)}
        className="relative"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 ? (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
            {unreadCount}
          </span>
        ) : null}
      </Button>

      {open ? (
        <div className="absolute right-0 z-40 mt-2 w-80 rounded-lg border border-border bg-popover p-3 shadow-lg">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <span className="text-xs font-semibold">Notifications ({unreadCount} unread)</span>
            {unreadCount > 0 ? (
              <button
                type="button"
                onClick={() => markAllMutation.mutate()}
                className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
              >
                <CheckCheck className="h-3 w-3" />
                Mark all read
              </button>
            ) : null}
          </div>

          <div className="max-h-72 space-y-2 overflow-y-auto py-2">
            {items.length === 0 ? (
              <p className="py-4 text-center text-xs text-muted-foreground">No notifications.</p>
            ) : (
              items.map((n) => (
                <Link
                  key={n.id}
                  href={n.targetUrl || "/admin/notifications"}
                  onClick={() => setOpen(false)}
                  className={`block rounded-md border p-2 text-xs transition-colors hover:bg-accent ${
                    n.isRead ? "border-border/50 opacity-75" : "border-primary/40 bg-primary/5"
                  }`}
                >
                  <p className="font-medium">{n.title}</p>
                  <p className="mt-0.5 line-clamp-2 text-muted-foreground">{n.message}</p>
                </Link>
              ))
            )}
          </div>

          <Link
            href="/admin/notifications"
            onClick={() => setOpen(false)}
            className="block border-t border-border pt-2 text-center text-xs font-medium text-primary hover:underline"
          >
            View all notifications
          </Link>
        </div>
      ) : null}
    </div>
  );
}
