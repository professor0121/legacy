"use client";

import { LogOut, ShieldAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function AdminShellControls() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function handleLogout(allDevices: boolean) {
    setBusy(true);
    try {
      await fetch(allDevices ? "/api/auth/logout-all" : "/api/auth/logout", {
        method: "POST",
      });
      router.push("/auth/login");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-2">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={busy}
        onClick={() => void handleLogout(true)}
        title="Revoke all active sessions across devices"
      >
        <ShieldAlert className="h-4 w-4" />
        <span className="hidden sm:inline">Revoke All</span>
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={busy}
        onClick={() => void handleLogout(false)}
      >
        <LogOut className="h-4 w-4" />
        <span>Sign Out</span>
      </Button>
    </div>
  );
}
