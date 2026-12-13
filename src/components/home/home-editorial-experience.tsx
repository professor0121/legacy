"use client";

import { useCallback, useState } from "react";
import { EditorialBlogAndNewsGrid } from "@/components/home/blog-feed-section";
import { BreakingNewsBar } from "@/components/home/breaking-news-bar";
import { ContentCarousel } from "@/components/home/content-carousel";
import { CoursesSpotlight } from "@/components/home/courses-spotlight";
import { ConversionCtaBanner } from "@/components/home/cta-banner";
import { HeroEditorialSection } from "@/components/home/hero-section";
import { TopicClustersSection } from "@/components/home/topic-clusters";
import { TopViewedLeaderboard } from "@/components/home/top-viewed-section";
import type { PublicCourseSummary } from "@/services/courses.service";
import type { PublicHighlightsPayload, PublicSiteShell } from "@/services/public-content.service";

interface HomeEditorialExperienceProps {
  shell: PublicSiteShell;
  initialHighlights: PublicHighlightsPayload;
  courses: PublicCourseSummary[];
}

export function HomeEditorialExperience({
  shell,
  initialHighlights,
  courses,
}: HomeEditorialExperienceProps) {
  const [highlights, setHighlights] = useState<PublicHighlightsPayload>(initialHighlights);

  const handleSync = useCallback((next: PublicHighlightsPayload) => {
    setHighlights(next);
  }, []);

  return (
    <div className="space-y-14 pb-12">
      <BreakingNewsBar items={highlights.newsPosts} />

      <HeroEditorialSection
        siteName={shell.siteName}
        tagline={shell.tagline}
        categories={shell.categories}
        featuredSlides={highlights.featuredSlides}
        onHighlightsSync={handleSync}
      />

      <ContentCarousel
        variant="topics"
        title="Explore Topic Hubs"
        subtitle="Jump straight into structured learning tracks and pillar guides."
        topics={highlights.topicClusters}
      />

      <TopViewedLeaderboard posts={highlights.topViewed} />

      <CoursesSpotlight courses={courses} />

      <ContentCarousel
        variant="posts"
        title="Editors' Picks & Featured Guides"
        subtitle="Curated deep dives, workflows, and standout reads across the publication."
        posts={highlights.featuredSlides}
        viewAllHref="/blog"
      />

      <ConversionCtaBanner variant="mid-page" siteName={shell.siteName} />

      <EditorialBlogAndNewsGrid
        posts={highlights.latestPosts}
        newsPosts={highlights.newsPosts}
        categories={shell.categories}
      />

      <TopicClustersSection clusters={highlights.topicClusters} />

      <ConversionCtaBanner variant="footer-banner" siteName={shell.siteName} />
    </div>
  );
}
