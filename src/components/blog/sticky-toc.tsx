"use client";

import { ListTree } from "lucide-react";
import { useEffect, useState } from "react";
import type { TocHeading } from "@/lib/google/docs-serializer";

export function StickyToc({ headings }: { headings: TocHeading[] }) {
  const [activeId, setActiveId] = useState<string>(headings[0]?.id ?? "");

  useEffect(() => {
    if (headings.length === 0 || typeof IntersectionObserver === "undefined") return;

    const elements = headings
      .map((h) => document.getElementById(h.id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: "-80px 0px -65% 0px", threshold: 0.1 }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [headings]);

  if (headings.length === 0) return null;

  return (
    <aside className="lg:order-2 lg:col-span-1">
      <div className="sticky top-24 rounded-xl border border-border bg-card p-4 shadow-xs">
        <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          <ListTree className="h-3.5 w-3.5 text-primary" />
          Table of Contents
        </p>
        <ul className="space-y-1.5 text-xs">
          {headings.map((heading) => {
            const isActive = activeId === heading.id;
            return (
              <li
                key={`${heading.id}-${heading.level}`}
                style={{ paddingLeft: `${Math.max(0, heading.level - 1) * 10}px` }}
              >
                <a
                  href={`#${heading.id}`}
                  className={`block border-l-2 py-0.5 pl-2.5 transition-colors ${
                    isActive
                      ? "border-primary font-semibold text-primary"
                      : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"
                  }`}
                >
                  {heading.text}
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </aside>
  );
}
