import Link from "next/link";
import type { ReactNode } from "react";
import { ThemeToggle } from "@/components/common/theme-toggle";

export default function FrontendLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-border bg-card/70 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link href="/" className="text-lg font-bold tracking-tight">
              WorkspacePress
            </Link>
            <nav className="hidden items-center gap-4 text-sm text-muted-foreground sm:flex">
              <Link href="/" className="transition-colors hover:text-foreground">
                Home
              </Link>
              <Link href="/admin" className="transition-colors hover:text-foreground">
                Admin CMS
              </Link>
              <Link href="/auth/login" className="transition-colors hover:text-foreground">
                Sign In
              </Link>
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">
        WorkspacePress — Powered by Next.js &amp; Google Workspace (Sheets, Docs, Drive)
      </footer>
    </div>
  );
}
