"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, CheckCheck, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface NotificationDto {
  id: string;
  type: string;
  title: string;
  message: string;
  targetUrl: string;
  isRead: boolean;
  createdAt: string;
}

interface NotificationPrefs {
  emailOnNewComment: boolean;
  emailOnSecurityAlert: boolean;
  emailOnContentWorkflow: boolean;
  inAppEnabled: boolean;
}

export function NotificationsManager() {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["admin-notifications"],
    queryFn: async () => {
      const res = await fetch("/api/admin/notifications", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load notifications");
      return (await res.json()) as { notifications: NotificationDto[]; unreadCount: number };
    },
  });

  const prefsQuery = useQuery({
    queryKey: ["admin-notification-prefs"],
    queryFn: async () => {
      const res = await fetch("/api/admin/notifications/preferences", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load preferences");
      return (await res.json()) as { preferences: NotificationPrefs };
    },
  });

  const markMutation = useMutation({
    mutationFn: async (payload: { id?: string; markAllRead?: boolean; isRead?: boolean }) => {
      await fetch("/api/admin/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["admin-notifications"] }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await fetch("/api/admin/notifications", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["admin-notifications"] }),
  });

  const prefsMutation = useMutation({
    mutationFn: async (next: NotificationPrefs) => {
      await fetch("/api/admin/notifications/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
    },
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: ["admin-notification-prefs"] }),
  });

  const prefs = prefsQuery.data?.preferences;
  const items = data?.notifications ?? [];

  return (
    <div className="space-y-6">
      {prefs ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Notification Preferences</CardTitle>
            <CardDescription>Choose which alerts trigger in-app and email delivery.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-6 text-xs">
            {(
              [
                ["inAppEnabled", "In-app notifications"],
                ["emailOnNewComment", "Email on new comment"],
                ["emailOnContentWorkflow", "Email on content workflow"],
                ["emailOnSecurityAlert", "Email on security alerts"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={prefs[key]}
                  onChange={(e) =>
                    prefsMutation.mutate({
                      ...prefs,
                      [key]: e.target.checked,
                    })
                  }
                />
                {label}
              </label>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <CardTitle className="text-base">
            Notification History ({data?.unreadCount ?? 0} unread)
          </CardTitle>
          {(data?.unreadCount ?? 0) > 0 ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => markMutation.mutate({ markAllRead: true })}
            >
              <CheckCheck className="h-4 w-4" />
              Mark All Read
            </Button>
          ) : null}
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading notifications...</p>
          ) : items.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">No notifications yet.</p>
          ) : (
            <div className="space-y-2">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-4 rounded-lg border border-border p-3 text-sm"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{item.title}</span>
                      <Badge variant={item.isRead ? "secondary" : "default"}>
                        {item.isRead ? "Read" : "Unread"}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{item.message}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {new Date(item.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    {!item.isRead ? (
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        title="Mark as read"
                        onClick={() => markMutation.mutate({ id: item.id, isRead: true })}
                      >
                        <Check className="h-4 w-4" />
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      title="Delete notification"
                      onClick={() => deleteMutation.mutate(item.id)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
