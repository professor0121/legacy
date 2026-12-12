"use client";

import { useQuery } from "@tanstack/react-query";
import { FileText, X } from "lucide-react";
import { useState } from "react";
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
  const [search, setSearch] = useState("");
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
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter media..."
            className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
          />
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
