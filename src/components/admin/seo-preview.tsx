"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface SeoPreviewProps {
  title: string;
  slug: string;
  seoTitle?: string;
  seoDescription?: string;
  excerpt?: string;
  basePath?: string;
  robotsIndex?: boolean;
  robotsFollow?: boolean;
}

export function SeoPreview({
  title,
  slug,
  seoTitle,
  seoDescription,
  excerpt,
  basePath = "/posts",
  robotsIndex = true,
  robotsFollow = true,
}: SeoPreviewProps) {
  const effectiveTitle = (seoTitle?.trim() || title || "Untitled").slice(0, 70);
  const effectiveDescription = (
    seoDescription?.trim() ||
    excerpt?.trim() ||
    "Add a meta description or excerpt to preview how search engines summarize this entry."
  ).slice(0, 165);

  const titleLen = effectiveTitle.length;
  const descLen = effectiveDescription.length;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Search Engine Preview</CardTitle>
        <CardDescription>
          Robots: {robotsIndex ? "index" : "noindex"}, {robotsFollow ? "follow" : "nofollow"}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="rounded-lg border border-border bg-background p-4">
          <div className="truncate text-xs text-emerald-700 dark:text-emerald-400">
            https://example.com{basePath}/{slug || "your-slug"}
          </div>
          <div className="mt-1 truncate text-base font-medium text-blue-700 dark:text-blue-400">
            {effectiveTitle}
          </div>
          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
            {effectiveDescription}
          </p>
        </div>
        <div className="flex justify-between text-[11px] text-muted-foreground">
          <span>Title: {titleLen}/60 chars</span>
          <span>Description: {descLen}/160 chars</span>
        </div>
      </CardContent>
    </Card>
  );
}
