import { ArrowRight, Search } from "lucide-react";
import Link from "next/link";
import { AnimatedFeaturedSlider } from "@/components/home/animated-featured-slider";
import { Badge } from "@/components/ui/badge";
import type { CategoryRecord } from "@/schemas/taxonomy.schema";
import type { PublicHighlightsPayload, PublicPostSummary } from "@/services/public-content.service";

interface HeroEditorialSectionProps {
  siteName: string;
  tagline: string;
  categories: CategoryRecord[];
  featuredSlides: PublicPostSummary[];
  onHighlightsSync?: (payload: PublicHighlightsPayload) => void;
}

export function HeroEditorialSection({
  siteName,
  tagline,
  categories,
  featuredSlides,
  onHighlightsSync,
}: HeroEditorialSectionProps) {
  return (
    <section className="relative overflow-hidden border-b border-border/70 bg-gradient-to-b from-primary/[0.04] via-background to-background">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:py-16">
        {/* Left Editorial Lead & Actions */}
        <div className="space-y-6 lg:col-span-6">
          <Badge variant="outline" className="px-3 py-1 text-xs">
            {tagline}
          </Badge>

          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl lg:leading-[1.1]">
            {siteName}
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Deep-dive playbooks, practical tutorials, and curated industry dispatches crafted for
            builders, marketers, and modern teams.
          </p>

          {/* Inline quick search (CSS-Tricks / DigitalOcean style) */}
          <form action="/search" method="GET" className="flex max-w-md gap-2">
            <div className="relative flex-1">
              <Search className="absolute top-3 left-3 h-4 w-4 text-muted-foreground" />
              <input
                type="search"
                name="q"
                placeholder="Search tutorials, SEO guides, news..."
                aria-label="Hero article search"
                className="h-10 w-full rounded-md border border-input bg-background pr-3 pl-9 text-sm shadow-xs focus:ring-2 focus:ring-ring focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="h-10 shrink-0 rounded-md border border-input bg-card px-4 text-sm font-medium hover:bg-accent"
            >
              Search
            </button>
          </form>

          {/* Primary & Secondary CTAs (keeps "Browse All Articles" visible for E2E) */}
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/blog"
              className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground shadow-xs hover:bg-primary/90"
            >
              Browse All Articles
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/contact"
              className="inline-flex h-10 items-center rounded-md border border-input bg-background px-5 text-sm font-medium shadow-xs hover:bg-accent"
            >
              Subscribe &amp; Updates
            </Link>
          </div>

          {categories.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs font-medium text-muted-foreground">Popular topics:</span>
              {categories.slice(0, 6).map((cat) => (
                <Link key={cat.id} href={`/categories/${cat.slug}`}>
                  <Badge variant="secondary" className="hover:bg-secondary/80">
                    {cat.name}
                  </Badge>
                </Link>
              ))}
            </div>
          ) : null}
        </div>

        {/* Right Auto-Updating Animated Slider */}
        <div className="lg:col-span-6">
          <AnimatedFeaturedSlider
            initialSlides={featuredSlides}
            onHighlightsSync={onHighlightsSync}
          />
        </div>
      </div>
    </section>
  );
}
