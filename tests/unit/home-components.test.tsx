import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CodeBlockCopy } from "@/components/blog/code-block-copy";
import { AnimatedFeaturedSlider } from "@/components/home/animated-featured-slider";
import { TopViewedLeaderboard } from "@/components/home/top-viewed-section";
import type { PublicPostSummary } from "@/services/public-content.service";

const samplePosts: PublicPostSummary[] = [
  {
    id: "p-1",
    title: "Technical SEO Playbook 2026",
    slug: "technical-seo-playbook",
    excerpt: "Improve crawl budget and structured data.",
    featuredImageUrl: null,
    categories: [{ id: "c-1", name: "SEO", slug: "seo" }],
    tags: [],
    author: { id: "u-1", displayName: "Alex Editor", bio: "" },
    publishedAt: "2026-12-01T10:00:00.000Z",
    readingTime: 6,
    isFeatured: true,
    viewCount: 124,
  },
  {
    id: "p-2",
    title: "Next.js App Router Caching Patterns",
    slug: "nextjs-caching-patterns",
    excerpt: "Bounded memory caches and fast SSR.",
    featuredImageUrl: null,
    categories: [{ id: "c-2", name: "Engineering", slug: "engineering" }],
    tags: [],
    author: { id: "u-1", displayName: "Alex Editor", bio: "" },
    publishedAt: "2026-12-02T10:00:00.000Z",
    readingTime: 8,
    isFeatured: true,
    viewCount: 89,
  },
];

describe("Editorial homepage and reading components", () => {
  it("cycles featured slider manually and pauses auto-advance", () => {
    render(<AnimatedFeaturedSlider initialSlides={samplePosts} />);

    expect(screen.getByText("Technical SEO Playbook 2026")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next slide" }));
    expect(screen.getByText("Next.js App Router Caching Patterns")).toBeInTheDocument();

    const pauseBtn = screen.getByRole("button", { name: /Pause auto slider/i });
    fireEvent.click(pauseBtn);
    expect(screen.getByRole("button", { name: /Resume auto slider/i })).toBeInTheDocument();
  });

  it("renders ranked Top Viewed leaderboard with view counts", () => {
    render(<TopViewedLeaderboard posts={samplePosts} />);

    expect(screen.getByText("Top Blogs by Views")).toBeInTheDocument();
    expect(screen.getByText(/124 views/i)).toBeInTheDocument();
    expect(screen.getByText("02")).toBeInTheDocument();
    expect(screen.getByText(/89 views/i)).toBeInTheDocument();
  });

  it("copies code snippet to clipboard in CodeBlockCopy", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    render(<CodeBlockCopy code="console.log('hello');" language="ts" />);

    expect(screen.getByText("ts")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Copy code snippet/i }));
    expect(writeText).toHaveBeenCalledWith("console.log('hello');");
  });
});
