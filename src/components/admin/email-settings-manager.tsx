"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Mail, Save, Send } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface SmtpSettingsDto {
  host: string;
  port: number;
  secure: boolean;
  username: string;
  senderName: string;
  senderEmail: string;
  replyTo: string;
  hasConfiguredPassword: boolean;
  isConfigured: boolean;
}

function EmailSettingsForm({ initial }: { initial: SmtpSettingsDto }) {
  const queryClient = useQueryClient();
  const [host, setHost] = useState(initial.host);
  const [port, setPort] = useState(initial.port);
  const [secure, setSecure] = useState(initial.secure);
  const [username, setUsername] = useState(initial.username);
  const [password, setPassword] = useState("");
  const [senderName, setSenderName] = useState(initial.senderName);
  const [senderEmail, setSenderEmail] = useState(initial.senderEmail);
  const [replyTo, setReplyTo] = useState(initial.replyTo);
  const [testRecipient, setTestRecipient] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/admin/email-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          host,
          port,
          secure,
          username,
          senderName,
          senderEmail,
          replyTo,
          ...(password.trim() ? { password } : {}),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to save email settings");
    },
    onSuccess: () => {
      setPassword("");
      setFeedback("SMTP configuration saved (credentials encrypted at rest).");
      void queryClient.invalidateQueries({ queryKey: ["admin-email-settings"] });
    },
    onError: (err) => setFeedback(err instanceof Error ? err.message : "Save failed"),
  });

  const testMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/admin/email-settings/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: testRecipient }),
      });
      const json = (await res.json()) as { messageId?: string; error?: string };
      if (!res.ok) throw new Error(json.error ?? "Test email failed");
      return json;
    },
    onSuccess: (res) => setFeedback(`Test email sent (messageId: ${res.messageId ?? "ok"}).`),
    onError: (err) => setFeedback(err instanceof Error ? err.message : "Test failed"),
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle>SMTP Transport Configuration</CardTitle>
            <CardDescription>
              Passwords are encrypted at rest with AES-256-GCM or loaded from server env vars and
              are never returned to the browser.
            </CardDescription>
          </div>
          <Badge variant={initial.isConfigured ? "success" : "secondary"}>
            {initial.isConfigured ? "Configured" : "Not Configured"}
          </Badge>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-4 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              setFeedback(null);
              saveMutation.mutate();
            }}
          >
            <input
              type="text"
              value={host}
              onChange={(e) => setHost(e.target.value)}
              placeholder="SMTP Host (e.g. smtp.gmail.com)"
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            />
            <input
              type="number"
              value={port}
              onChange={(e) => setPort(Number(e.target.value) || 587)}
              placeholder="SMTP Port (587)"
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            />
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="SMTP Username"
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                initial.hasConfiguredPassword
                  ? "Password configured (leave blank to keep)"
                  : "SMTP Password / App Password"
              }
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            />
            <input
              type="text"
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder="Sender Name"
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            />
            <input
              type="email"
              value={senderEmail}
              onChange={(e) => setSenderEmail(e.target.value)}
              placeholder="Sender Email"
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            />
            <input
              type="email"
              value={replyTo}
              onChange={(e) => setReplyTo(e.target.value)}
              placeholder="Reply-To Email (optional)"
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={secure}
                onChange={(e) => setSecure(e.target.checked)}
              />
              Use Implicit TLS (Port 465)
            </label>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={saveMutation.isPending}>
                <Save className="h-4 w-4" />
                {saveMutation.isPending ? "Saving..." : "Save SMTP Settings"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Mail className="h-4 w-4" />
            Send Authorized Test Email
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="flex flex-wrap gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              setFeedback(null);
              testMutation.mutate();
            }}
          >
            <input
              type="email"
              required
              value={testRecipient}
              onChange={(e) => setTestRecipient(e.target.value)}
              placeholder="recipient@example.com"
              className="h-9 w-72 rounded-md border border-input bg-background px-3 text-sm"
            />
            <Button type="submit" variant="outline" disabled={testMutation.isPending}>
              <Send className="h-4 w-4" />
              {testMutation.isPending ? "Sending..." : "Send Test Email"}
            </Button>
          </form>
          {feedback ? <p className="mt-3 text-xs text-muted-foreground">{feedback}</p> : null}
        </CardContent>
      </Card>
    </div>
  );
}

export function EmailSettingsManager() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-email-settings"],
    queryFn: async () => {
      const res = await fetch("/api/admin/email-settings", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load email settings");
      return (await res.json()) as { settings: SmtpSettingsDto };
    },
  });

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading SMTP settings...</p>;
  if (error || !data?.settings) {
    return (
      <p className="text-sm text-destructive">
        {error instanceof Error ? error.message : "Failed to load email settings"}
      </p>
    );
  }

  return <EmailSettingsForm initial={data.settings} />;
}
