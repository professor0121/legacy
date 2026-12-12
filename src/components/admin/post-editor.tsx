"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Eye, History, ImagePlus, RotateCcw, Save, Send, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { MediaPickerDialog } from "@/components/admin/media-picker-dialog";
import { RichTextEditor } from "@/components/admin/rich-text-editor";
import { SeoPreview } from "@/components/admin/seo-preview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { BlogContentDocument } from "@/lib/google/docs-serializer";
import { slugify } from "@/lib/utils";
import type { PostRecord } from "@/schemas/post.schema";
import type { CategoryRecord, TagRecord } from "@/schemas/taxonomy.schema";

interface PostEditorProps {
  mode: "create" | "edit";
  initialPost?: PostRecord;
  initialContent?: BlogContentDocument;
  categories: CategoryRecord[];
  tags: TagRecord[];
  canPublish: boolean;
}

const DEFAULT_CONTENT: BlogContentDocument = {
  schemaVersion: 1,
  blocks: [{ type: "paragraph", runs: [{ text: "" }] }],
};

export function PostEditor({
  mode,
  initialPost,
  initialContent,
  categories,
  tags,
  canPublish,
}: PostEditorProps) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [title, setTitle] = useState(initialPost?.title ?? "");
  const [slug, setSlug] = useState(initialPost?.slug ?? "");
  const [slugLocked, setSlugLocked] = useState(Boolean(initialPost?.slug));
  const [excerpt, setExcerpt] = useState(initialPost?.excerpt ?? "");
  const [content, setContent] = useState<BlogContentDocument>(initialContent ?? DEFAULT_CONTENT);
  const [featuredMediaId, setFeaturedMediaId] = useState(initialPost?.featuredMediaId ?? "");
  const [galleryMediaIds, setGalleryMediaIds] = useState<string[]>(
    initialPost?.galleryMediaIds ?? []
  );
  const [pickerMode, setPickerMode] = useState<"featured" | "gallery" | "inline" | null>(null);
  const [categoryIds, setCategoryIds] = useState<string[]>(initialPost?.categoryIds ?? []);
  const [tagIds, setTagIds] = useState<string[]>(initialPost?.tagIds ?? []);
  const [status, setStatus] = useState<"draft" | "published" | "scheduled" | "archived">(
    initialPost?.status ?? "draft"
  );
  const [visibility, setVisibility] = useState<"public" | "private" | "unlisted">(
    initialPost?.visibility ?? "public"
  );
  const [scheduledAt, setScheduledAt] = useState(initialPost?.scheduledAt ?? "");
  const [allowComments, setAllowComments] = useState(initialPost?.allowComments ?? true);
  const [isFeatured, setIsFeatured] = useState(initialPost?.isFeatured ?? false);
  const [seoTitle, setSeoTitle] = useState(initialPost?.seoTitle ?? "");
  const [seoDescription, setSeoDescription] = useState(initialPost?.seoDescription ?? "");
  const [seoKeywords, setSeoKeywords] = useState(initialPost?.seoKeywords ?? "");
  const [canonicalUrl, setCanonicalUrl] = useState(initialPost?.canonicalUrl ?? "");
  const [robotsIndex, setRobotsIndex] = useState(initialPost?.robotsIndex ?? true);
  const [robotsFollow, setRobotsFollow] = useState(initialPost?.robotsFollow ?? true);
  const [version, setVersion] = useState(initialPost?.version ?? 1);

  const [showPreview, setShowPreview] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const revisionsQuery = useQuery({
    queryKey: ["post-revisions", initialPost?.id],
    enabled: mode === "edit" && Boolean(initialPost?.id),
    queryFn: async () => {
      const res = await fetch(`/api/admin/posts/${initialPost!.id}/revisions`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Failed to load revision history");
      return (await res.json()) as {
        googleDocRevisions: Array<{ id: string; modifiedTime: string; authorName: string }>;
        snapshots: Array<{ fileId: string; fileName: string; createdTime: string }>;
      };
    },
  });

  const handleTitleChange = (nextTitle: string) => {
    setTitle(nextTitle);
    setIsDirty(true);
    if (!slugLocked) {
      setSlug(slugify(nextTitle));
    }
  };

  const persistPost = useCallback(
    async (options: {
      overrideStatus?: "draft" | "published" | "scheduled" | "archived";
      saveSnapshot?: boolean;
      isAutosave?: boolean;
    } = {}) => {
      setErrorMessage(null);
      const effectiveStatus = options.overrideStatus ?? status;

      if (!title.trim()) {
        if (!options.isAutosave) setErrorMessage("Post title is required.");
        return;
      }

      const payload = {
        title: title.trim(),
        slug: slug.trim() || slugify(title),
        excerpt,
        content,
        featuredMediaId,
        galleryMediaIds,
        categoryIds,
        tagIds,
        status: effectiveStatus,
        visibility,
        scheduledAt: effectiveStatus === "scheduled" ? scheduledAt : "",
        allowComments,
        isFeatured,
        canonicalUrl,
        seoTitle,
        seoDescription,
        seoKeywords,
        robotsIndex,
        robotsFollow,
      };

      if (mode === "create") {
        const res = await fetch("/api/admin/posts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = (await res.json()) as { post?: PostRecord; error?: string };
        if (!res.ok || !json.post) {
          throw new Error(json.error ?? "Failed to create post");
        }
        setIsDirty(false);
        router.push(`/admin/posts/${json.post.id}`);
        router.refresh();
        return;
      }

      const res = await fetch(`/api/admin/posts/${initialPost!.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          expectedVersion: version,
          saveSnapshot: options.saveSnapshot ?? !options.isAutosave,
        }),
      });
      const json = (await res.json()) as { post?: PostRecord; error?: string };
      if (!res.ok || !json.post) {
        throw new Error(json.error ?? "Failed to save post");
      }

      setVersion(json.post.version);
      setStatus(json.post.status);
      setSlug(json.post.slug);
      setIsDirty(false);
      setSaveMessage(
        options.isAutosave
          ? `Autosaved v${json.post.version} at ${new Date().toLocaleTimeString()}`
          : `Saved v${json.post.version} to Google Sheets & Docs`
      );
      void queryClient.invalidateQueries({ queryKey: ["post-revisions", initialPost!.id] });
      void queryClient.invalidateQueries({ queryKey: ["admin-posts"] });
    },
    [
      allowComments,
      canonicalUrl,
      categoryIds,
      content,
      excerpt,
      featuredMediaId,
      galleryMediaIds,
      initialPost,
      isFeatured,
      mode,
      queryClient,
      robotsFollow,
      robotsIndex,
      router,
      scheduledAt,
      seoDescription,
      seoKeywords,
      seoTitle,
      slug,
      status,
      tagIds,
      title,
      version,
      visibility,
    ]
  );

  // Debounced autosave for existing posts
  useEffect(() => {
    if (mode !== "edit" || !isDirty) return;
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);

    autosaveTimerRef.current = setTimeout(() => {
      void persistPost({ isAutosave: true, saveSnapshot: false }).catch((err) => {
        setErrorMessage(err instanceof Error ? err.message : "Autosave failed");
      });
    }, 4500);

    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, [isDirty, mode, persistPost]);

  const saveMutation = useMutation({
    mutationFn: persistPost,
    onError: (err) => setErrorMessage(err instanceof Error ? err.message : "Save failed"),
  });

  const duplicateMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/admin/posts/${initialPost!.id}/duplicate`, {
        method: "POST",
      });
      const json = (await res.json()) as { post?: PostRecord; error?: string };
      if (!res.ok || !json.post) throw new Error(json.error ?? "Duplicate failed");
      return json.post;
    },
    onSuccess: (copy) => {
      router.push(`/admin/posts/${copy.id}`);
    },
    onError: (err) => setErrorMessage(err instanceof Error ? err.message : "Duplicate failed"),
  });

  const restoreMutation = useMutation({
    mutationFn: async (snapshotFileId: string) => {
      const res = await fetch(`/api/admin/posts/${initialPost!.id}/revisions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ snapshotFileId }),
      });
      const json = (await res.json()) as { post?: PostRecord; error?: string };
      if (!res.ok || !json.post) throw new Error(json.error ?? "Restore failed");
      return json.post;
    },
    onSuccess: () => {
      router.refresh();
      window.location.reload();
    },
    onError: (err) => setErrorMessage(err instanceof Error ? err.message : "Restore failed"),
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/admin/posts/${initialPost!.id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = (await res.json()) as { error?: string };
        throw new Error(json.error ?? "Delete failed");
      }
    },
    onSuccess: () => {
      router.push("/admin/posts");
      router.refresh();
    },
    onError: (err) => setErrorMessage(err instanceof Error ? err.message : "Delete failed"),
  });

  const toggleId = (list: string[], id: string, setter: (next: string[]) => void) => {
    setIsDirty(true);
    setter(list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Badge variant={status === "published" ? "success" : "secondary"}>{status}</Badge>
          {mode === "edit" ? (
            <span className="font-mono text-xs text-muted-foreground">v{version}</span>
          ) : null}
          {saveMessage ? (
            <span className="text-xs text-emerald-700 dark:text-emerald-300">{saveMessage}</span>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setShowPreview((p) => !p)}>
            <Eye className="h-4 w-4" />
            {showPreview ? "Hide Preview" : "Preview"}
          </Button>
          {mode === "edit" ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={duplicateMutation.isPending}
              onClick={() => duplicateMutation.mutate()}
            >
              <Copy className="h-4 w-4" />
              Duplicate
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={saveMutation.isPending}
            onClick={() => saveMutation.mutate({ overrideStatus: "draft", saveSnapshot: true })}
          >
            <Save className="h-4 w-4" />
            Save Draft
          </Button>
          {canPublish ? (
            <Button
              type="button"
              size="sm"
              disabled={saveMutation.isPending}
              onClick={() =>
                saveMutation.mutate({
                  overrideStatus: status === "scheduled" ? "scheduled" : "published",
                  saveSnapshot: true,
                })
              }
            >
              <Send className="h-4 w-4" />
              {status === "scheduled" ? "Schedule" : status === "published" ? "Update Published" : "Publish"}
            </Button>
          ) : null}
        </div>
      </div>

      {errorMessage ? (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {errorMessage}
        </div>
      ) : null}

      {showPreview ? (
        <Card>
          <CardHeader>
            <CardTitle>{title || "Untitled Preview"}</CardTitle>
            <CardDescription>/posts/{slug || "untitled"} · Excerpt: {excerpt || "None"}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {content.blocks.map((block, idx) => {
              if (block.type === "heading") {
                return (
                  <p key={idx} className="text-lg font-bold">
                    {block.runs.map((r) => r.text).join("")}
                  </p>
                );
              }
              if (block.type === "paragraph") {
                return <p key={idx}>{block.runs.map((r) => r.text).join("")}</p>;
              }
              if (block.type === "blockquote") {
                return (
                  <blockquote key={idx} className="border-l-2 border-primary pl-3 italic">
                    {block.runs.map((r) => r.text).join("")}
                  </blockquote>
                );
              }
              if (block.type === "codeBlock") {
                return (
                  <pre key={idx} className="overflow-x-auto rounded bg-muted p-3 font-mono text-xs">
                    {block.code}
                  </pre>
                );
              }
              return null;
            })}
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardContent className="space-y-4 pt-6">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="Enter post title..."
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-base font-medium"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Slug</label>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => {
                    setSlugLocked(true);
                    setIsDirty(true);
                    setSlug(e.target.value);
                  }}
                  placeholder="post-url-slug"
                  className="h-9 w-full rounded-md border border-input bg-background px-3 font-mono text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium">Excerpt</label>
                <textarea
                  rows={2}
                  value={excerpt}
                  onChange={(e) => {
                    setIsDirty(true);
                    setExcerpt(e.target.value);
                  }}
                  placeholder="Short summary for cards and social sharing..."
                  className="w-full rounded-md border border-input bg-background p-3 text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium">Article Content (Synced to Google Docs)</label>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setPickerMode("inline")}
                  >
                    <ImagePlus className="h-4 w-4" />
                    Insert Media
                  </Button>
                </div>
                <RichTextEditor
                  value={content}
                  onChange={(next) => {
                    setIsDirty(true);
                    setContent(next);
                  }}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">SEO Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <input
                type="text"
                value={seoTitle}
                onChange={(e) => {
                  setIsDirty(true);
                  setSeoTitle(e.target.value);
                }}
                placeholder="SEO Title (defaults to post title)"
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              />
              <textarea
                rows={2}
                value={seoDescription}
                onChange={(e) => {
                  setIsDirty(true);
                  setSeoDescription(e.target.value);
                }}
                placeholder="Meta Description"
                className="w-full rounded-md border border-input bg-background p-3 text-sm"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={seoKeywords}
                  onChange={(e) => {
                    setIsDirty(true);
                    setSeoKeywords(e.target.value);
                  }}
                  placeholder="Keywords (comma-separated)"
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                />
                <input
                  type="url"
                  value={canonicalUrl}
                  onChange={(e) => {
                    setIsDirty(true);
                    setCanonicalUrl(e.target.value);
                  }}
                  placeholder="Canonical URL (optional)"
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                />
              </div>
              <div className="flex gap-6 text-xs">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={robotsIndex}
                    onChange={(e) => {
                      setIsDirty(true);
                      setRobotsIndex(e.target.checked);
                    }}
                  />
                  Robots Index
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={robotsFollow}
                    onChange={(e) => {
                      setIsDirty(true);
                      setRobotsFollow(e.target.checked);
                    }}
                  />
                  Robots Follow
                </label>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Publishing</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="space-y-1">
                <label className="text-xs font-medium">Status</label>
                <select
                  value={status}
                  onChange={(e) => {
                    setIsDirty(true);
                    setStatus(e.target.value as typeof status);
                  }}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="draft">Draft</option>
                  {canPublish ? <option value="published">Published</option> : null}
                  {canPublish ? <option value="scheduled">Scheduled</option> : null}
                  <option value="archived">Archived</option>
                </select>
              </div>

              {status === "scheduled" ? (
                <div className="space-y-1">
                  <label className="text-xs font-medium">Scheduled ISO / Date-Time</label>
                  <input
                    type="datetime-local"
                    value={scheduledAt ? scheduledAt.slice(0, 16) : ""}
                    onChange={(e) => {
                      setIsDirty(true);
                      setScheduledAt(e.target.value ? new Date(e.target.value).toISOString() : "");
                    }}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                  />
                </div>
              ) : null}

              <div className="space-y-1">
                <label className="text-xs font-medium">Visibility</label>
                <select
                  value={visibility}
                  onChange={(e) => {
                    setIsDirty(true);
                    setVisibility(e.target.value as typeof visibility);
                  }}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="public">Public</option>
                  <option value="unlisted">Unlisted</option>
                  <option value="private">Private</option>
                </select>
              </div>

              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={allowComments}
                  onChange={(e) => {
                    setIsDirty(true);
                    setAllowComments(e.target.checked);
                  }}
                />
                Allow comments
              </label>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => {
                    setIsDirty(true);
                    setIsFeatured(e.target.checked);
                  }}
                />
                Sticky / Featured post
              </label>

              {mode === "edit" ? (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  className="w-full"
                  disabled={deleteMutation.isPending}
                  onClick={() => {
                    if (window.confirm("Move this post's Google Doc to Trash and delete row?")) {
                      deleteMutation.mutate();
                    }
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                  Delete Post
                </Button>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Featured Image &amp; Gallery</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div className="space-y-2">
                <p className="font-medium">Featured Image</p>
                {featuredMediaId ? (
                  <div className="relative overflow-hidden rounded-md border border-border">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/media/${featuredMediaId}/file`}
                      alt="Featured preview"
                      className="h-32 w-full object-cover"
                    />
                    <Button
                      type="button"
                      size="icon"
                      variant="destructive"
                      className="absolute top-2 right-2 h-6 w-6"
                      onClick={() => {
                        setIsDirty(true);
                        setFeaturedMediaId("");
                      }}
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="w-full"
                  onClick={() => setPickerMode("featured")}
                >
                  <ImagePlus className="h-4 w-4" />
                  {featuredMediaId ? "Change Featured Image" : "Select Featured Image"}
                </Button>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="font-medium">Gallery ({galleryMediaIds.length})</p>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setPickerMode("gallery")}
                  >
                    + Add Image
                  </Button>
                </div>
                {galleryMediaIds.length > 0 ? (
                  <div className="grid grid-cols-3 gap-2">
                    {galleryMediaIds.map((gid) => (
                      <div key={gid} className="relative overflow-hidden rounded border border-border">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`/api/media/${gid}/file`}
                          alt="Gallery item"
                          className="h-14 w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setIsDirty(true);
                            setGalleryMediaIds((prev) => prev.filter((id) => id !== gid));
                          }}
                          className="absolute top-0.5 right-0.5 rounded bg-black/70 p-0.5 text-white"
                          aria-label="Remove gallery image"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Categories &amp; Tags</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div>
                <p className="mb-1.5 font-medium">Categories</p>
                <div className="max-h-36 space-y-1 overflow-y-auto">
                  {categories.length === 0 ? (
                    <p className="text-muted-foreground">No categories yet.</p>
                  ) : (
                    categories.map((cat) => (
                      <label key={cat.id} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={categoryIds.includes(cat.id)}
                          onChange={() => toggleId(categoryIds, cat.id, setCategoryIds)}
                        />
                        {cat.name}
                      </label>
                    ))
                  )}
                </div>
              </div>
              <div>
                <p className="mb-1.5 font-medium">Tags</p>
                <div className="max-h-36 space-y-1 overflow-y-auto">
                  {tags.length === 0 ? (
                    <p className="text-muted-foreground">No tags yet.</p>
                  ) : (
                    tags.map((tag) => (
                      <label key={tag.id} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={tagIds.includes(tag.id)}
                          onChange={() => toggleId(tagIds, tag.id, setTagIds)}
                        />
                        {tag.name}
                      </label>
                    ))
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          <SeoPreview
            title={title}
            slug={slug}
            seoTitle={seoTitle}
            seoDescription={seoDescription}
            excerpt={excerpt}
            robotsIndex={robotsIndex}
            robotsFollow={robotsFollow}
          />

          {mode === "edit" ? (
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <History className="h-4 w-4" />
                  <CardTitle className="text-base">Revision History</CardTitle>
                </div>
                <CardDescription>
                  App snapshots &amp; Google Docs native revisions.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {revisionsQuery.isLoading ? (
                  <p className="text-muted-foreground">Loading revisions...</p>
                ) : (revisionsQuery.data?.snapshots.length ?? 0) === 0 ? (
                  <p className="text-muted-foreground">
                    Save a draft or publish to create restorable content snapshots.
                  </p>
                ) : (
                  revisionsQuery.data?.snapshots.map((snap) => (
                    <div
                      key={snap.fileId}
                      className="flex items-center justify-between gap-2 rounded border border-border p-2"
                    >
                      <span className="truncate font-mono text-[11px]">{snap.fileName}</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={restoreMutation.isPending}
                        onClick={() => restoreMutation.mutate(snap.fileId)}
                        title="Restore this snapshot"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>

      <MediaPickerDialog
        open={pickerMode !== null}
        onClose={() => setPickerMode(null)}
        filterType={pickerMode === "inline" ? "all" : "image"}
        title={
          pickerMode === "featured"
            ? "Choose Featured Image"
            : pickerMode === "gallery"
              ? "Add Image to Gallery"
              : "Insert Media into Article"
        }
        onSelect={(item) => {
          setIsDirty(true);
          if (pickerMode === "featured") {
            setFeaturedMediaId(item.id);
          } else if (pickerMode === "gallery") {
            setGalleryMediaIds((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));
          } else if (pickerMode === "inline") {
            setContent((prev) => ({
              ...prev,
              blocks: [
                ...prev.blocks,
                item.mimeType.startsWith("image/")
                  ? {
                      type: "image",
                      mediaId: item.id,
                      alt: item.altText || item.originalName,
                      caption: item.caption || undefined,
                    }
                  : item.mimeType === "application/pdf"
                    ? {
                        type: "pdfDownload",
                        mediaId: item.id,
                        label: item.title || item.originalName,
                      }
                    : {
                        type: "embed",
                        url: item.url,
                      },
              ],
            }));
          }
        }}
      />
    </div>
  );
}
