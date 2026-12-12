"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { ExternalLink, Save } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface SeoConfig {
  siteTitle: string;
  siteDescription: string;
  titleTemplate: string;
  defaultOgMediaId: string;
  canonicalBaseUrl: string;
  robotsIndex: boolean;
  robotsFollow: boolean;
  organizationName: string;
  organizationLogoUrl: string;
  twitterHandle: string;
  socialProfileUrls: string[];
  googleVerificationCode: string;
  bingVerificationCode: string;
  enableJsonLd: boolean;
}

function SeoForm({ initial }: { initial: SeoConfig }) {
  const [form, setForm] = useState<SeoConfig>(initial);
  const [socialsText, setSocialsText] = useState(initial.socialProfileUrls.join("\n"));
  const [feedback, setFeedback] = useState<string | null>(null);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload: SeoConfig = {
        ...form,
        socialProfileUrls: socialsText
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean),
      };
      const res = await fetch("/api/admin/seo", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to save SEO settings");
    },
    onSuccess: () => setFeedback("SEO configuration saved to SEOSettings sheet."),
    onError: (err) => setFeedback(err instanceof Error ? err.message : "Save failed"),
  });

  return (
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
          <CardTitle>Technical SEO Endpoints</CardTitle>
          <CardDescription>Live generated endpoints for search engines and readers.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3 text-xs">
          <a
            href="/sitemap.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-md border border-border px-3 py-1.5 hover:bg-accent"
          >
            /sitemap.xml <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <a
            href="/robots.txt"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-md border border-border px-3 py-1.5 hover:bg-accent"
          >
            /robots.txt <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <a
            href="/feed.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-md border border-border px-3 py-1.5 hover:bg-accent"
          >
            /feed.xml (RSS 2.0) <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Global Metadata &amp; Canonical Defaults</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <input
            type="text"
            required
            value={form.siteTitle}
            onChange={(e) => setForm({ ...form, siteTitle: e.target.value })}
            placeholder="Default Site Title"
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          />
          <input
            type="text"
            value={form.titleTemplate}
            onChange={(e) => setForm({ ...form, titleTemplate: e.target.value })}
            placeholder="%s | WorkspacePress"
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          />
          <input
            type="url"
            required
            value={form.canonicalBaseUrl}
            onChange={(e) => setForm({ ...form, canonicalBaseUrl: e.target.value })}
            placeholder="https://example.com"
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          />
          <input
            type="text"
            value={form.twitterHandle}
            onChange={(e) => setForm({ ...form, twitterHandle: e.target.value })}
            placeholder="@twitterhandle"
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          />
          <textarea
            rows={2}
            value={form.siteDescription}
            onChange={(e) => setForm({ ...form, siteDescription: e.target.value })}
            placeholder="Default Meta Description"
            className="sm:col-span-2 rounded-md border border-input bg-background p-3 text-sm"
          />
          <div className="flex flex-wrap gap-6 text-xs sm:col-span-2">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.robotsIndex}
                onChange={(e) => setForm({ ...form, robotsIndex: e.target.checked })}
              />
              Allow Search Indexing (robots index)
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.robotsFollow}
                onChange={(e) => setForm({ ...form, robotsFollow: e.target.checked })}
              />
              Allow Link Following (robots follow)
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.enableJsonLd}
                onChange={(e) => setForm({ ...form, enableJsonLd: e.target.checked })}
              />
              Emit JSON-LD Structured Data
            </label>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Organization, Verification &amp; Social Profiles</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <input
            type="text"
            value={form.organizationName}
            onChange={(e) => setForm({ ...form, organizationName: e.target.value })}
            placeholder="Organization Name"
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          />
          <input
            type="text"
            value={form.organizationLogoUrl}
            onChange={(e) => setForm({ ...form, organizationLogoUrl: e.target.value })}
            placeholder="Organization Logo URL"
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          />
          <input
            type="text"
            value={form.googleVerificationCode}
            onChange={(e) => setForm({ ...form, googleVerificationCode: e.target.value })}
            placeholder="Google Search Console HTML Verification Code"
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          />
          <input
            type="text"
            value={form.bingVerificationCode}
            onChange={(e) => setForm({ ...form, bingVerificationCode: e.target.value })}
            placeholder="Bing Webmaster Verification Code"
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          />
          <textarea
            rows={3}
            value={socialsText}
            onChange={(e) => setSocialsText(e.target.value)}
            placeholder="Social profile URLs (one per line)"
            className="sm:col-span-2 rounded-md border border-input bg-background p-3 text-sm"
          />
        </CardContent>
      </Card>

      {feedback ? <p className="text-xs text-muted-foreground">{feedback}</p> : null}
      <Button type="submit" disabled={saveMutation.isPending}>
        <Save className="h-4 w-4" />
        {saveMutation.isPending ? "Saving..." : "Save SEO Configuration"}
      </Button>
    </form>
  );
}

export function SeoSettingsManager() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-seo"],
    queryFn: async () => {
      const res = await fetch("/api/admin/seo", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load SEO configuration");
      return (await res.json()) as { seo: SeoConfig };
    },
  });

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading SEO settings...</p>;
  if (error || !data?.seo) {
    return (
      <p className="text-sm text-destructive">
        {error instanceof Error ? error.message : "Unable to load SEO settings"}
      </p>
    );
  }

  return <SeoForm initial={data.seo} />;
}
