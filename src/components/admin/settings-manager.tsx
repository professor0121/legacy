"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { Save } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface SettingsPayload {
  general: {
    siteName: string;
    tagline: string;
    siteUrl: string;
    contactEmail: string;
    footerText: string;
    copyrightText: string;
    defaultLanguage: string;
    timezone: string;
  };
  theme: {
    defaultMode: "light" | "dark" | "system";
    primaryColor: string;
    accentColor: string;
  };
  menus: {
    header: Array<{ label: string; href: string }>;
    footer: Array<{ label: string; href: string }>;
  };
}

function SettingsForm({ initial }: { initial: SettingsPayload }) {
  const [siteName, setSiteName] = useState(initial.general.siteName);
  const [tagline, setTagline] = useState(initial.general.tagline);
  const [siteUrl, setSiteUrl] = useState(initial.general.siteUrl);
  const [contactEmail, setContactEmail] = useState(initial.general.contactEmail);
  const [footerText, setFooterText] = useState(initial.general.footerText);
  const [copyrightText, setCopyrightText] = useState(initial.general.copyrightText);
  const [primaryColor, setPrimaryColor] = useState(initial.theme.primaryColor);
  const [accentColor, setAccentColor] = useState(initial.theme.accentColor);
  const [headerJson, setHeaderJson] = useState(JSON.stringify(initial.menus.header, null, 2));
  const [footerJson, setFooterJson] = useState(JSON.stringify(initial.menus.footer, null, 2));
  const [feedback, setFeedback] = useState<string | null>(null);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const header = JSON.parse(headerJson) as Array<{ label: string; href: string }>;
      const footer = JSON.parse(footerJson) as Array<{ label: string; href: string }>;

      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          general: {
            siteName,
            tagline,
            siteUrl,
            contactEmail,
            footerText,
            copyrightText,
            defaultLanguage: "en",
            timezone: "UTC",
          },
          theme: {
            defaultMode: "system",
            primaryColor,
            accentColor,
          },
          menus: { header, footer },
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Failed to save settings");
    },
    onSuccess: () => setFeedback("Settings saved to Google Sheets."),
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
          <CardTitle>General Site Settings</CardTitle>
          <CardDescription>Persisted in SiteSettings sheet.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <input
            type="text"
            required
            value={siteName}
            onChange={(e) => setSiteName(e.target.value)}
            placeholder="Website Name"
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          />
          <input
            type="text"
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            placeholder="Tagline"
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          />
          <input
            type="url"
            required
            value={siteUrl}
            onChange={(e) => setSiteUrl(e.target.value)}
            placeholder="https://example.com"
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          />
          <input
            type="email"
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            placeholder="Contact Email"
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          />
          <input
            type="text"
            value={footerText}
            onChange={(e) => setFooterText(e.target.value)}
            placeholder="Footer text"
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          />
          <input
            type="text"
            value={copyrightText}
            onChange={(e) => setCopyrightText(e.target.value)}
            placeholder="Copyright text"
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Theme &amp; Navigation Menus</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="text-xs font-medium">Primary Color</label>
            <input
              type="text"
              value={primaryColor}
              onChange={(e) => setPrimaryColor(e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-3 font-mono text-xs"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Accent Color</label>
            <input
              type="text"
              value={accentColor}
              onChange={(e) => setAccentColor(e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-3 font-mono text-xs"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Header Menu (JSON)</label>
            <textarea
              rows={5}
              value={headerJson}
              onChange={(e) => setHeaderJson(e.target.value)}
              className="w-full rounded-md border border-input bg-background p-2 font-mono text-xs"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Footer Menu (JSON)</label>
            <textarea
              rows={5}
              value={footerJson}
              onChange={(e) => setFooterJson(e.target.value)}
              className="w-full rounded-md border border-input bg-background p-2 font-mono text-xs"
            />
          </div>
        </CardContent>
      </Card>

      {feedback ? <p className="text-xs text-muted-foreground">{feedback}</p> : null}
      <Button type="submit" disabled={saveMutation.isPending}>
        <Save className="h-4 w-4" />
        {saveMutation.isPending ? "Saving..." : "Save Settings"}
      </Button>
    </form>
  );
}

export function SettingsManager() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-settings"],
    queryFn: async () => {
      const res = await fetch("/api/admin/settings", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load settings");
      return (await res.json()) as {
        general?: Partial<SettingsPayload["general"]>;
        theme?: Partial<SettingsPayload["theme"]>;
        menus?: Partial<SettingsPayload["menus"]>;
      };
    },
  });

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading settings...</p>;
  if (error) {
    return (
      <p className="text-sm text-destructive">
        {error instanceof Error ? error.message : "Failed to load settings"}
      </p>
    );
  }

  const initial: SettingsPayload = {
    general: {
      siteName: data?.general?.siteName ?? "WorkspacePress",
      tagline: data?.general?.tagline ?? "Powered by Google Workspace",
      siteUrl: data?.general?.siteUrl ?? "http://localhost:3000",
      contactEmail: data?.general?.contactEmail ?? "",
      footerText: data?.general?.footerText ?? "",
      copyrightText: data?.general?.copyrightText ?? "",
      defaultLanguage: data?.general?.defaultLanguage ?? "en",
      timezone: data?.general?.timezone ?? "UTC",
    },
    theme: {
      defaultMode: data?.theme?.defaultMode ?? "system",
      primaryColor: data?.theme?.primaryColor ?? "#1d4ed8",
      accentColor: data?.theme?.accentColor ?? "#0f766e",
    },
    menus: {
      header: data?.menus?.header ?? [
        { label: "Home", href: "/" },
        { label: "Blog", href: "/blog" },
      ],
      footer: data?.menus?.footer ?? [{ label: "Privacy Policy", href: "/privacy-policy" }],
    },
  };

  return <SettingsForm initial={initial} />;
}
