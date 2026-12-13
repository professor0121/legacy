"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { MediaWithUsage } from "@/services/media.service";

interface MediaPickerDialogProps {
  open: boolean;
  onClose: () => void;
  onSelect: (item: MediaWithUsage) => void;
  filterType?: "all" | "image" | "pdf";
  title?: string;
}

export function MediaPickerDialog({
  open,
  onClose,
  onSelect,
  filterType = "all",
  title = "Select Media from Google Drive",
}: MediaPickerDialogProps) {
  const queryClient = useQueryClient();
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const [search, setSearch] = useState("");
  const [uploadError, setUploadError] = useState<string | null>(null);

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["admin-media"],
    enabled: open,
    queryFn: async () => {
      const res = await fetch("/api/admin/media", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load media");
      const json = (await res.json()) as { media: MediaWithUsage[] };
      return json.media;
    },
  });

  const uploadMutation = useMutation({
    mutationFn: async (files: File[]) => {
      setUploadError(null);
      const formData = new FormData();
      formData.set("visibility", "public");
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
      void queryClient.invalidateQueries({ queryKey: ["admin-media"] });
      const first = uploaded[0];
      if (first) {
        onSelect(first);
        onClose();
      }
    },
    onError: (err) => setUploadError(err instanceof Error ? err.message : "Upload failed"),
  });

  if (!open) return null;

  const filtered = items.filter((item) => {
    if (filterType === "image" && !item.mimeType.startsWith("image/")) return false;
    if (filterType === "pdf" && item.mimeType !== "application/pdf") return false;
    if (search.trim()) {
      return item.originalName.toLowerCase().includes(search.trim().toLowerCase());
    }
    return true;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[80vh] w-full max-w-3xl overflow-hidden rounded-xl border border-border bg-card shadow-lg">
        <div className="flex items-center justify-between border-b border-border px-5 py-3">
          <h2 className="font-semibold">{title}</h2>
          <Button type="button" size="icon" variant="ghost" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="space-y-4 overflow-y-auto p-5">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter media..."
              className="h-9 flex-1 rounded-md border border-input bg-background px-3 text-sm"
            />
            <input
              ref={uploadInputRef}
              type="file"
              accept={filterType === "image" ? "image/*,.svg" : "image/*,application/pdf,video/mp4,video/webm,.svg"}
              className="hidden"
              onChange={(e) => {
                const selectedFiles = e.target.files ? Array.from(e.target.files) : [];
                e.target.value = "";
                if (selectedFiles.length > 0) {
                  uploadMutation.mutate(selectedFiles);
                }
              }}
            />
            <Button
              type="button"
              size="sm"
              disabled={uploadMutation.isPending}
              onClick={() => uploadInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" />
              {uploadMutation.isPending ? "Uploading..." : "Upload File"}
            </Button>
          </div>
          {uploadError ? (
            <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {uploadError}
            </p>
          ) : null}
          {isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Loading...</p>
          ) : filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No matching media files. Upload assets in Media Library first.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-3 md:grid-cols-4">
              {filtered.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelect(item);
                    onClose();
                  }}
                  className="overflow-hidden rounded-lg border border-border bg-background text-left transition-colors hover:border-primary"
                >
                  <div className="flex h-24 items-center justify-center bg-muted/40">
                    {item.mimeType.startsWith("image/") ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.url}
                        alt={item.altText || item.originalName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <FileText className="h-8 w-8 text-muted-foreground" />
                    )}
                  </div>
                  <p className="truncate p-2 text-[11px] font-medium">{item.originalName}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
