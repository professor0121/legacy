"use client";

import { ChevronDown, Menu, Search, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ThemeToggle } from "@/components/common/theme-toggle";
import type { CategoryRecord } from "@/schemas/taxonomy.schema";

interface SiteHeaderProps {
  siteName: string;
  headerMenu: Array<{ label: string; href: string }>;
  categories: CategoryRecord[];
}

export function SiteHeader({ siteName, headerMenu, categories }: SiteHeaderProps) {
  const [topicsOpen, setTopicsOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card/92 backdrop-blur-md">
      <div
        aria-hidden="true"
        className="h-1 w-full bg-[linear-gradient(90deg,#FF671F_0%,#FF671F_33.33%,#FFFFFF_33.33%,#FFFFFF_66.66%,#046A38_66.66%,#046A38_100%)]"
      />
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#06038D] text-xs font-bold text-white shadow-xs">
              <Sparkles className="h-4 w-4 text-[#FF671F]" />
            </span>
            <span className="text-[#06038D] dark:text-white">{siteName}</span>
          </Link>

          <nav className="hidden items-center gap-5 text-sm text-muted-foreground md:flex">
            {headerMenu.map((item) => (
              <Link
                key={`${item.href}-${item.label}`}
                href={item.href}
                className="transition-colors hover:text-foreground"
              >
                {item.label}
              </Link>
            ))}

            {categories.length > 0 ? (
              <div
                className="relative"
                onMouseEnter={() => setTopicsOpen(true)}
                onMouseLeave={() => setTopicsOpen(false)}
              >
                <button
                  type="button"
                  onClick={() => setTopicsOpen((prev) => !prev)}
                  aria-expanded={topicsOpen}
                  className="inline-flex items-center gap-1 py-2 transition-colors hover:text-foreground"
                >
                  Topics
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
                {topicsOpen ? (
                  <div className="absolute top-full left-0 z-40 w-72 rounded-xl border border-border bg-popover p-3 shadow-lg">
                    <div className="mb-2 flex items-center justify-between px-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Topic Clusters
                      </p>
                      <Link
                        href="/topics"
                        onClick={() => setTopicsOpen(false)}
                        className="text-[11px] font-medium text-primary hover:underline"
                      >
                        All →
                      </Link>
                    </div>
                    <div className="grid gap-1">
                      {categories.slice(0, 8).map((cat) => (
                        <Link
                          key={cat.id}
                          href={`/categories/${cat.slug}`}
                          onClick={() => setTopicsOpen(false)}
                          className="rounded-md px-2.5 py-1.5 text-sm text-foreground transition-colors hover:bg-accent"
                        >
                          <span className="font-medium">{cat.name}</span>
                          {cat.description ? (
                            <span className="block truncate text-xs text-muted-foreground">
                              {cat.description}
                            </span>
                          ) : null}
                        </Link>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <form action="/search" method="GET" className="hidden sm:block">
            <div className="relative">
              <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
              <input
                type="search"
                name="q"
                placeholder="Search articles..."
                aria-label="Search articles"
                className="h-9 w-44 rounded-md border border-input bg-background pr-3 pl-8 text-xs transition-all focus:w-56 focus:outline-none"
              />
            </div>
          </form>
          <ThemeToggle />
          <button
            type="button"
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-input bg-background text-foreground md:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen ? (
        <div className="border-t border-border bg-card px-4 py-4 md:hidden">
          <form action="/search" method="GET" className="mb-3">
            <div className="relative">
              <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
              <input
                type="search"
                name="q"
                placeholder="Search articles..."
                aria-label="Search articles mobile"
                className="h-9 w-full rounded-md border border-input bg-background pr-3 pl-8 text-xs"
              />
            </div>
          </form>
          <nav className="flex flex-col gap-2 text-sm">
            {headerMenu.map((item) => (
              <Link
                key={`mob-${item.href}-${item.label}`}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-md px-2 py-1.5 hover:bg-accent"
              >
                {item.label}
              </Link>
            ))}
            {categories.slice(0, 6).map((cat) => (
              <Link
                key={`mob-cat-${cat.id}`}
                href={`/categories/${cat.slug}`}
                onClick={() => setMobileOpen(false)}
                className="rounded-md px-2 py-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                Topic: {cat.name}
              </Link>
            ))}
          </nav>
        </div>
      ) : null}
    </header>
  );
}
