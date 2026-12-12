"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PlugZap, PowerOff, RefreshCw, Save, Send } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { IntegrationLogRecord } from "@/schemas/operations.schema";
import type {
  IntegrationKey,
  IntegrationsOverview,
} from "@/services/integrations.service";

interface IntegrationsApiResponse {
  overview: IntegrationsOverview;
  logs: IntegrationLogRecord[];
}

const BADGE_VARIANT: Record<
  "connected" | "configured" | "disconnected" | "error",
  "success" | "warning" | "secondary" | "destructive"
> = {
  connected: "success",
  configured: "warning",
  disconnected: "secondary",
  error: "destructive",
};

function IntegrationsForm({
  initial,
  logs,
}: {
  initial: IntegrationsOverview;
  logs: IntegrationLogRecord[];
}) {
  const queryClient = useQueryClient();

  const [gsc, setGsc] = useState(initial.gsc);
  const [ga4, setGa4] = useState(initial.ga4);
  const [metaPixel, setMetaPixel] = useState(initial.metaPixel);
  const [metaAppId, setMetaAppId] = useState(initial.metaGraph.appId);
  const [metaGraphEnabled, setMetaGraphEnabled] = useState(initial.metaGraph.enabled);
  const [metaGraphToken, setMetaGraphToken] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/admin/integrations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gsc,
          ga4,
          metaPixel,
          metaGraph: {
            enabled: metaGraphEnabled,
            appId: metaAppId,
            ...(metaGraphToken.trim() ? { accessToken: metaGraphToken } : {}),
          },
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to save integration settings");
    },
    onSuccess: () => {
      setMetaGraphToken("");
      setFeedback("Integration settings saved.");
      void queryClient.invalidateQueries({ queryKey: ["admin-integrations"] });
    },
    onError: (err) => setFeedback(err instanceof Error ? err.message : "Save failed"),
  });

  const testMutation = useMutation({
    mutationFn: async (key: IntegrationKey) => {
      const res = await fetch(`/api/admin/integrations/${key}/test`, { method: "POST" });
      const json = (await res.json()) as {
        status?: { name: string; connectionStatus: string; lastError: string };
        error?: string;
      };
      if (!res.ok) throw new Error(json.error ?? "Test failed");
      return json.status;
    },
    onSuccess: (status) => {
      setFeedback(
        status
          ? `${status.name}: ${status.connectionStatus}${status.lastError ? ` (${status.lastError})` : ""}`
          : "Connection tested."
      );
      void queryClient.invalidateQueries({ queryKey: ["admin-integrations"] });
    },
    onError: (err) => setFeedback(err instanceof Error ? err.message : "Test failed"),
  });

  const disconnectMutation = useMutation({
    mutationFn: async (key: IntegrationKey) => {
      const res = await fetch(`/api/admin/integrations/${key}/disconnect`, { method: "POST" });
      if (!res.ok) throw new Error("Disconnect failed");
    },
    onSuccess: () => {
      setFeedback("Integration disconnected.");
      void queryClient.invalidateQueries({ queryKey: ["admin-integrations"] });
    },
  });

  const submitSitemapMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/admin/integrations/gsc/submit-sitemap", { method: "POST" });
      const json = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) throw new Error(json.error ?? "Sitemap submission failed");
      return json.message;
    },
    onSuccess: (msg) => {
      setFeedback(msg ?? "Sitemap submitted.");
      void queryClient.invalidateQueries({ queryKey: ["admin-integrations"] });
    },
    onError: (err) => setFeedback(err instanceof Error ? err.message : "Submission failed"),
  });

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {initial.statuses.map((st) => (
          <Card key={st.key}>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm">{st.name}</CardTitle>
                <Badge variant={BADGE_VARIANT[st.connectionStatus]}>{st.connectionStatus}</Badge>
              </div>
              <CardDescription className="text-[11px]">
                {st.configured ? "Configured" : "Not configured"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {st.lastSyncAt ? (
                <p className="text-muted-foreground">
                  Last sync: {new Date(st.lastSyncAt).toLocaleString()}
                </p>
              ) : null}
              {st.lastError ? <p className="text-destructive">{st.lastError}</p> : null}
              <div className="flex gap-2 pt-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => testMutation.mutate(st.key)}
                  disabled={testMutation.isPending}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Test
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => disconnectMutation.mutate(st.key)}
                  disabled={disconnectMutation.isPending}
                >
                  <PowerOff className="h-3.5 w-3.5" />
                  Disconnect
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {feedback ? (
        <div className="rounded-md border border-border bg-card px-4 py-2 text-xs text-muted-foreground">
          {feedback}
        </div>
      ) : null}

      <form
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          setFeedback(null);
          saveMutation.mutate();
        }}
      >
        <Card>
          <CardHeader>
            <CardTitle className="text-base">A. Google Search Console</CardTitle>
            <CardDescription>
              Property status is verified only via Google Search Console API.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <input
              type="text"
              value={gsc.siteUrl}
              onChange={(e) => setGsc({ ...gsc, siteUrl: e.target.value })}
              placeholder="Property URL (https://example.com or sc-domain:example.com)"
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            />
            <input
              type="text"
              value={gsc.verificationMetaToken}
              onChange={(e) => setGsc({ ...gsc, verificationMetaToken: e.target.value })}
              placeholder="HTML google-site-verification token"
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            />
            <p className="text-xs text-muted-foreground sm:col-span-2">
              DNS TXT guidance: <code>{gsc.dnsTxtGuidance || "Add google-site-verification TXT record at your DNS host."}</code>
            </p>
            <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={gsc.enabled}
                  onChange={(e) => setGsc({ ...gsc, enabled: e.target.checked })}
                />
                Enable Search Console integration
              </label>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={submitSitemapMutation.isPending}
                onClick={() => submitSitemapMutation.mutate()}
              >
                <Send className="h-3.5 w-3.5" />
                Submit /sitemap.xml
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">B. Google Analytics 4</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <input
              type="text"
              value={ga4.measurementId}
              onChange={(e) => setGa4({ ...ga4, measurementId: e.target.value })}
              placeholder="Measurement ID (G-XXXXXXXXXX)"
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            />
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={ga4.enabled}
                  onChange={(e) => setGa4({ ...ga4, enabled: e.target.checked })}
                />
                Enabled
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={ga4.consentRequired}
                  onChange={(e) => setGa4({ ...ga4, consentRequired: e.target.checked })}
                />
                Require Consent
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={ga4.anonymizeIp}
                  onChange={(e) => setGa4({ ...ga4, anonymizeIp: e.target.checked })}
                />
                Anonymize IP
              </label>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">C. Meta Pixel &amp; Meta Graph API (Separated)</CardTitle>
            <CardDescription>
              Meta Pixel tracks browser events only; Meta Graph API requires a separate App ID and
              server-side token.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <input
              type="text"
              value={metaPixel.pixelId}
              onChange={(e) => setMetaPixel({ ...metaPixel, pixelId: e.target.value })}
              placeholder="Meta Pixel ID (numeric)"
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            />
            <input
              type="text"
              value={metaPixel.domainVerificationCode}
              onChange={(e) =>
                setMetaPixel({ ...metaPixel, domainVerificationCode: e.target.value })
              }
              placeholder="Meta Domain Verification Meta-Tag Code"
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            />
            <div className="flex flex-wrap gap-4 text-xs sm:col-span-2">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={metaPixel.enabled}
                  onChange={(e) => setMetaPixel({ ...metaPixel, enabled: e.target.checked })}
                />
                Enable Meta Pixel
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={metaPixel.trackPageView}
                  onChange={(e) => setMetaPixel({ ...metaPixel, trackPageView: e.target.checked })}
                />
                Track PageView
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={metaPixel.consentRequired}
                  onChange={(e) =>
                    setMetaPixel({ ...metaPixel, consentRequired: e.target.checked })
                  }
                />
                Require Consent
              </label>
            </div>

            <input
              type="text"
              value={metaAppId}
              onChange={(e) => setMetaAppId(e.target.value)}
              placeholder="Meta App ID (Graph API)"
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            />
            <input
              type="password"
              value={metaGraphToken}
              onChange={(e) => setMetaGraphToken(e.target.value)}
              placeholder={
                initial.metaGraph.hasServerToken
                  ? "Server Graph token configured (leave blank to keep)"
                  : "Meta Graph Access Token (server-only)"
              }
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            />
            <label className="flex items-center gap-2 text-xs sm:col-span-2">
              <input
                type="checkbox"
                checked={metaGraphEnabled}
                onChange={(e) => setMetaGraphEnabled(e.target.checked)}
              />
              Enable Meta Graph API Integration
            </label>
          </CardContent>
        </Card>

        <Button type="submit" disabled={saveMutation.isPending}>
          <Save className="h-4 w-4" />
          {saveMutation.isPending ? "Saving..." : "Save Integration Settings"}
        </Button>
      </form>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <PlugZap className="h-4 w-4" />
            Recent Integration Logs
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {logs.length === 0 ? (
            <p className="text-muted-foreground">No integration log events recorded yet.</p>
          ) : (
            logs.map((log) => (
              <div key={log.id} className="flex items-center justify-between gap-2 rounded border border-border px-3 py-2">
                <div>
                  <span className="font-mono font-semibold">{log.integrationName}</span> ·{" "}
                  <span>{log.action}</span> — <span className="text-muted-foreground">{log.message}</span>
                </div>
                <Badge
                  variant={
                    log.status === "success"
                      ? "success"
                      : log.status === "warning"
                        ? "warning"
                        : "destructive"
                  }
                >
                  {log.status}
                </Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function IntegrationsManager() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-integrations"],
    queryFn: async () => {
      const res = await fetch("/api/admin/integrations", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load integrations");
      return (await res.json()) as IntegrationsApiResponse;
    },
  });

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading integrations...</p>;
  if (error || !data?.overview) {
    return (
      <p className="text-sm text-destructive">
        {error instanceof Error ? error.message : "Failed to load integrations"}
      </p>
    );
  }

  return <IntegrationsForm initial={data.overview} logs={data.logs} />;
}
