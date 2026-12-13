"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Copy,
  Download,
  FileText,
  Film,
  Grid,
  Image as ImageIcon,
  List,
  RefreshCw,
  Trash2,
  Upload,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { MediaWithUsage } from "@/services/media.service";

async function fetchMediaLibrary(): Promise<MediaWithUsage[]> {
  const res = await fetch("/api/admin/media", { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to load media library");
  const json = (await res.json()) as { media: MediaWithUsage[] };
  return json.media;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function MediaLibrary() {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);

  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "image" | "pdf" | "video">("all");
  const [sortBy, setSortBy] = useState<"date" | "name" | "size">("date");
  const [uploadVisibility, setUploadVisibility] = useState<"public" | "private">("public");
  const [isDragging, setIsDragging] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeItem, setActiveItem] = useState<MediaWithUsage | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [editTitle, setEditTitle] = useState("");
  const [editAlt, setEditAlt] = useState("");
  const [editCaption, setEditCaption] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editVisibility, setEditVisibility] = useState<"public" | "private">("public");

  const { data: items = [], isLoading, error } = useQuery({
    queryKey: ["admin-media"],
    queryFn: fetchMediaLibrary,
  });

  const openInspector = (item: MediaWithUsage) => {
    setActiveItem(item);
    setEditTitle(item.title);
    setEditAlt(item.altText);
    setEditCaption(item.caption);
    setEditDesc(item.description);
    setEditVisibility(item.visibility);
  };

  const uploadMutation = useMutation({
    mutationFn: async (files: File[]) => {
      if (files.length === 0) {
        throw new Error("No files selected.");
      }
      const formData = new FormData();
      formData.set("visibility", uploadVisibility);
      files.forEach((f) => formData.append("files", f));
      const res = await fetch("/api/admin/media", { method: "POST", body: formData });
      const rawText = await res.text();
      let json: { uploaded?: MediaWithUsage[]; error?: string } = {};
      try {
        json = JSON.parse(rawText) as { uploaded?: MediaWithUsage[]; error?: string };
      } catch {
        throw new Error(`Upload failed (HTTP ${res.status}).`);
      }
      if (!res.ok) throw new Error(json.error ?? `Upload failed (HTTP ${res.status}).`);
      return json.uploaded ?? [];
    },
    onSuccess: (uploaded) => {
      setFeedback({
        type: "success",
        text: `Uploaded ${uploaded.length} file(s) to Google Drive.`,
      });
      void queryClient.invalidateQueries({ queryKey: ["admin-media"] });
    },
    onError: (err) =>
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Upload failed",
      }),
  });

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!activeItem) return;
      const res = await fetch(`/api/admin/media/${activeItem.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle,
          altText: editAlt,
          caption: editCaption,
          description: editDesc,
          visibility: editVisibility,
          expectedVersion: activeItem.version,
        }),
      });
      const json = (await res.json()) as { media?: MediaWithUsage; error?: string };
      if (!res.ok || !json.media) throw new Error(json.error ?? "Update failed");
      return json.media;
    },
    onSuccess: (updated) => {
      if (updated) {
        setActiveItem({ ...activeItem!, ...updated });
      }
      setFeedback({ type: "success", text: "Media metadata updated." });
      void queryClient.invalidateQueries({ queryKey: ["admin-media"] });
    },
    onError: (err) =>
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Update failed",
      }),
  });

  const replaceMutation = useMutation({
    mutationFn: async (file: File) => {
      if (!activeItem) return;
      const formData = new FormData();
      formData.set("file", file);
      formData.set("expectedVersion", String(activeItem.version));
      const res = await fetch(`/api/admin/media/${activeItem.id}`, {
        method: "PUT",
        body: formData,
      });
      const json = (await res.json()) as { media?: MediaWithUsage; error?: string };
      if (!res.ok) throw new Error(json.error ?? "Replace failed");
      return json.media;
    },
    onSuccess: () => {
      setFeedback({ type: "success", text: "File content replaced in Google Drive." });
      void queryClient.invalidateQueries({ queryKey: ["admin-media"] });
    },
    onError: (err) =>
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Replace failed",
      }),
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const res = await fetch("/api/admin/media", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error ?? "Delete failed");
      }
    },
    onSuccess: () => {
      setSelectedIds([]);
      setActiveItem(null);
      setFeedback({ type: "success", text: "Selected media moved to Google Drive Trash." });
      void queryClient.invalidateQueries({ queryKey: ["admin-media"] });
    },
    onError: (err) =>
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Delete failed",
      }),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((item) => {
        if (typeFilter === "image" && !item.mimeType.startsWith("image/")) return false;
        if (typeFilter === "pdf" && item.mimeType !== "application/pdf") return false;
        if (typeFilter === "video" && !item.mimeType.startsWith("video/")) return false;
        if (q) {
          return (
            item.originalName.toLowerCase().includes(q) ||
            item.title.toLowerCase().includes(q) ||
            item.altText.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "name") return a.originalName.localeCompare(b.originalName);
        if (sortBy === "size") return b.sizeBytes - a.sizeBytes;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [items, search, sortBy, typeFilter]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-6">
      <Card
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const droppedFiles = Array.from(e.dataTransfer.files);
          if (droppedFiles.length > 0) {
            uploadMutation.mutate(droppedFiles);
          }
        }}
        className={isDragging ? "border-primary bg-primary/5" : ""}
      >
        <CardContent className="flex flex-col items-center justify-between gap-4 py-6 sm:flex-row">
          <div className="space-y-1 text-center sm:text-left">
            <p className="font-medium">Upload to Google Drive Media Library</p>
            <p className="text-xs text-muted-foreground">
              Drag &amp; drop JPG, PNG, WebP, AVIF, GIF, PDF, MP4, WebM, or sanitized SVG.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Upload visibility"
              value={uploadVisibility}
              onChange={(e) => setUploadVisibility(e.target.value as "public" | "private")}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="public">Public Asset</option>
              <option value="private">Private Asset</option>
            </select>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,application/pdf,video/mp4,video/webm,.svg"
              className="hidden"
              onChange={(e) => {
                // Snapshot FileList to File[] before resetting input value (FileList is live)
                const selectedFiles = e.target.files ? Array.from(e.target.files) : [];
                e.target.value = "";
                if (selectedFiles.length > 0) {
                  uploadMutation.mutate(selectedFiles);
                }
              }}
            />
            <Button
              type="button"
              disabled={uploadMutation.isPending}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" />
              {uploadMutation.isPending ? "Uploading..." : "Select Files"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {feedback ? (
        <div
          className={
            feedback.type === "error"
              ? "rounded-md border border-destructive/40 bg-destructive/10 px-4 py-2 text-xs text-destructive"
              : "rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-700 dark:text-emerald-300"
          }
        >
          {feedback.text}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            placeholder="Search media..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 w-56 rounded-md border border-input bg-background px-3 text-sm"
          />
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="all">All Types</option>
            <option value="image">Images</option>
            <option value="pdf">PDFs</option>
            <option value="video">Videos</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="date">Newest First</option>
            <option value="name">File Name</option>
            <option value="size">File Size</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          {selectedIds.length > 0 ? (
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={() => {
                if (window.confirm(`Delete ${selectedIds.length} media file(s)?`)) {
                  bulkDeleteMutation.mutate(selectedIds);
                }
              }}
            >
              <Trash2 className="h-4 w-4" />
              Delete ({selectedIds.length})
            </Button>
          ) : null}
          <Button
            type="button"
            size="sm"
            variant={viewMode === "grid" ? "secondary" : "outline"}
            onClick={() => setViewMode("grid")}
          >
            <Grid className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant={viewMode === "list" ? "secondary" : "outline"}
            onClick={() => setViewMode("list")}
          >
            <List className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className={activeItem ? "lg:col-span-2" : "lg:col-span-3"}>
          {isLoading ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Loading media...</p>
          ) : error ? (
            <p className="py-10 text-center text-sm text-destructive">
              {error instanceof Error ? error.message : "Failed to load media"}
            </p>
          ) : filtered.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No media assets found.
            </p>
          ) : viewMode === "grid" ? (
            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
              {filtered.map((item) => (
                <div
                  key={item.id}
                  className={`overflow-hidden rounded-lg border bg-card transition-shadow hover:shadow-sm ${
                    activeItem?.id === item.id ? "ring-2 ring-primary" : "border-border"
                  }`}
                >
                  <div
                    onClick={() => openInspector(item)}
                    className="relative flex h-40 cursor-pointer items-center justify-center bg-muted/40"
                  >
                    {item.mimeType.startsWith("image/") ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.url}
                        alt={item.altText || item.originalName}
                        className="h-full w-full object-cover"
                      />
                    ) : item.mimeType === "application/pdf" ? (
                      <FileText className="h-10 w-10 text-muted-foreground" />
                    ) : (
                      <Film className="h-10 w-10 text-muted-foreground" />
                    )}
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(item.id)}
                      onChange={() => toggleSelect(item.id)}
                      onClick={(e) => e.stopPropagation()}
                      className="absolute top-2 left-2 h-4 w-4"
                    />
                    <Badge
                      variant={item.visibility === "public" ? "success" : "warning"}
                      className="absolute top-2 right-2 text-[10px]"
                    >
                      {item.visibility}
                    </Badge>
                  </div>
                  <div className="p-3 text-xs">
                    <p className="truncate font-medium">{item.title || item.originalName}</p>
                    <p className="mt-0.5 text-muted-foreground">
                      {formatBytes(item.sizeBytes)} · {item.usage.length} ref(s)
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-border bg-card">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-muted/40 text-muted-foreground">
                  <tr>
                    <th className="p-3" />
                    <th className="p-3">File</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Size</th>
                    <th className="p-3">Visibility</th>
                    <th className="p-3">Refs</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => openInspector(item)}
                      className="cursor-pointer hover:bg-muted/20"
                    >
                      <td className="p-3" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(item.id)}
                          onChange={() => toggleSelect(item.id)}
                        />
                      </td>
                      <td className="p-3 font-medium">{item.originalName}</td>
                      <td className="p-3">{item.mimeType}</td>
                      <td className="p-3">{formatBytes(item.sizeBytes)}</td>
                      <td className="p-3">{item.visibility}</td>
                      <td className="p-3">{item.usage.length}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {activeItem ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ImageIcon className="h-4 w-4" />
                Asset Inspector
              </CardTitle>
              <CardDescription className="truncate font-mono text-[11px]">
                Drive ID: {activeItem.driveFileId}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    void navigator.clipboard.writeText(
                      `${window.location.origin}${activeItem.url}`
                    );
                    setFeedback({ type: "success", text: "Copied media URL." });
                  }}
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copy URL
                </Button>
                <a
                  href={`${activeItem.url}?download=1`}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-input px-3 font-medium hover:bg-accent"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </a>
                <input
                  ref={replaceInputRef}
                  type="file"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      replaceMutation.mutate(f);
                      e.target.value = "";
                    }
                  }}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => replaceInputRef.current?.click()}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Replace
                </Button>
              </div>

              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                placeholder="Title"
                className="h-8 w-full rounded-md border border-input bg-background px-2.5"
              />
              <input
                type="text"
                value={editAlt}
                onChange={(e) => setEditAlt(e.target.value)}
                placeholder="Alt text"
                className="h-8 w-full rounded-md border border-input bg-background px-2.5"
              />
              <input
                type="text"
                value={editCaption}
                onChange={(e) => setEditCaption(e.target.value)}
                placeholder="Caption"
                className="h-8 w-full rounded-md border border-input bg-background px-2.5"
              />
              <textarea
                rows={2}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                placeholder="Description"
                className="w-full rounded-md border border-input bg-background p-2"
              />
              <select
                value={editVisibility}
                onChange={(e) => setEditVisibility(e.target.value as "public" | "private")}
                className="h-8 w-full rounded-md border border-input bg-background px-2.5"
              >
                <option value="public">Public</option>
                <option value="private">Private</option>
              </select>

              <div className="rounded border border-border bg-muted/40 p-2">
                <p className="font-medium">Usage References ({activeItem.usage.length})</p>
                {activeItem.usage.length === 0 ? (
                  <p className="mt-1 text-muted-foreground">Not referenced in any content.</p>
                ) : (
                  <ul className="mt-1 space-y-1">
                    {activeItem.usage.map((ref, idx) => (
                      <li key={idx}>
                        {ref.entityType}: {ref.title} ({ref.field})
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  className="flex-1"
                  disabled={updateMutation.isPending}
                  onClick={() => updateMutation.mutate()}
                >
                  Save Metadata
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={() => {
                    if (window.confirm("Delete this media file?")) {
                      bulkDeleteMutation.mutate([activeItem.id]);
                    }
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
