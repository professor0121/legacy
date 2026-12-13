"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-lg rounded-xl border border-destructive/30 bg-card p-6 text-center">
      <h2 className="text-lg font-semibold">Admin Dashboard Error</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        {error.message || "Failed to load administrative view."}
      </p>
      <div className="mt-4 flex justify-center gap-3">
        <Button type="button" size="sm" onClick={() => reset()}>
          Retry
        </Button>
        <Link
          href="/admin"
          className="inline-flex h-8 items-center rounded-md border border-input px-3 text-xs font-medium hover:bg-accent"
        >
          Dashboard Home
        </Link>
      </div>
    </div>
  );
}
