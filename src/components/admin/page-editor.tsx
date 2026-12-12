"use client";

import { useMutation } from "@tanstack/react-query";
import { Save, Send, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { RichTextEditor } from "@/components/admin/rich-text-editor";
import { SeoPreview } from "@/components/admin/seo-preview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { BlogContentDocument } from "@/lib/google/docs-serializer";
import type { PageRecord } from "@/schemas/page.schema";

interface PageEditorProps {
  initialPage: PageRecord;
  initialContent: BlogContentDocument;
  allPages: PageRecord[];
  canPublish: boolean;
}

export function PageEditor({
  initialPage,
  initialContent,
  allPages,
  canPublish,
}: PageEditorProps) {
  const router = useRouter();
  const [title, setTitle] = useState(initialPage.title);
  const [slug, setSlug] = useState(initialPage.slug);
  const [content, setContent] = useState<BlogContentDocument>(initialContent);
  const [template, setTemplate] = useState(initialPage.template);
  const [parentPageId, setParentPageId] = useState(initialPage.parentPageId);
  const [menuOrder, setMenuOrder] = useState(initialPage.menuOrder);
  const [status, setStatus] = useState(initialPage.status);
  const [seoTitle, setSeoTitle] = useState(initialPage.seoTitle);
  const [seoDescription, setSeoDescription] = useState(initialPage.seoDescription);
  const [canonicalUrl, setCanonicalUrl] = useState(initialPage.canonicalUrl);
  const [robotsIndex, setRobotsIndex] = useState(initialPage.robotsIndex);
  const [robotsFollow, setRobotsFollow] = useState(initialPage.robotsFollow);
  const [version, setVersion] = useState(initialPage.version);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const saveMutation = useMutation({
    mutationFn: async (overrideStatus?: "draft" | "published" | "archived") => {
      const res = await fetch(`/api/admin/pages/${initialPage.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          slug,
          content,
          template,
          parentPageId,
          menuOrder,
          status: overrideStatus ?? status,
          seoTitle,
          seoDescription,
          canonicalUrl,
          robotsIndex,
          robotsFollow,
          saveSnapshot: true,
          expectedVersion: version,
        }),
      });
      const json = (await res.json()) as { page?: PageRecord; error?: string };
      if (!res.ok || !json.page) throw new Error(json.error ?? "Failed to update page");
      return json.page;
    },
    onSuccess: (updated) => {
      setVersion(updated.version);
      setStatus(updated.status);
      setSlug(updated.slug);
      setErrorMsg(null);
      setMessage(`Saved page v${updated.version} to Google Sheets & Docs.`);
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : "Save failed"),
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/admin/pages/${initialPage.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
    },
    onSuccess: () => {
      router.push("/admin/pages");
      router.refresh();
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : "Delete failed"),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Badge variant={status === "published" ? "success" : "secondary"}>{status}</Badge>
          <span className="font-mono text-xs text-muted-foreground">v{version}</span>
          {message ? <span className="text-xs text-emerald-700">{message}</span> : null}
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={saveMutation.isPending}
            onClick={() => saveMutation.mutate("draft")}
          >
            <Save className="h-4 w-4" />
            Save Draft
          </Button>
          {canPublish ? (
            <Button
              type="button"
              size="sm"
              disabled={saveMutation.isPending}
              onClick={() => saveMutation.mutate("published")}
            >
              <Send className="h-4 w-4" />
              Publish Page
            </Button>
          ) : null}
        </div>
      </div>

      {errorMsg ? (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {errorMsg}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardContent className="space-y-4 pt-6">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Page title"
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-base font-medium"
              />
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="page-slug"
                className="h-9 w-full rounded-md border border-input bg-background px-3 font-mono text-xs"
              />
              <RichTextEditor value={content} onChange={setContent} />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Page Attributes</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <select
                value={template}
                onChange={(e) => setTemplate(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="default">Default</option>
                <option value="landing">Landing</option>
                <option value="legal">Legal</option>
                <option value="contact">Contact</option>
              </select>

              <select
                value={parentPageId}
                onChange={(e) => setParentPageId(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">No Parent Page</option>
                {allPages
                  .filter((p) => p.id !== initialPage.id)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
              </select>

              <input
                type="number"
                min={0}
                value={menuOrder}
                onChange={(e) => setMenuOrder(Number(e.target.value) || 0)}
                placeholder="Menu order"
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              />

              <input
                type="text"
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                placeholder="SEO Title"
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              />
              <textarea
                rows={2}
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
                placeholder="Meta Description"
                className="w-full rounded-md border border-input bg-background p-3 text-sm"
              />
              <input
                type="url"
                value={canonicalUrl}
                onChange={(e) => setCanonicalUrl(e.target.value)}
                placeholder="Canonical URL"
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              />
              <div className="flex gap-4 text-xs">
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={robotsIndex}
                    onChange={(e) => setRobotsIndex(e.target.checked)}
                  />
                  Index
                </label>
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={robotsFollow}
                    onChange={(e) => setRobotsFollow(e.target.checked)}
                  />
                  Follow
                </label>
              </div>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="w-full"
                onClick={() => {
                  if (window.confirm("Delete this page and trash its Google Doc?")) {
                    deleteMutation.mutate();
                  }
                }}
              >
                <Trash2 className="h-4 w-4" />
                Delete Page
              </Button>
            </CardContent>
          </Card>

          <SeoPreview
            title={title}
            slug={slug}
            seoTitle={seoTitle}
            seoDescription={seoDescription}
            basePath="/pages"
            robotsIndex={robotsIndex}
            robotsFollow={robotsFollow}
          />
        </div>
      </div>
    </div>
  );
}
