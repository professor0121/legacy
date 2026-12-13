import type { Metadata } from "next";
import { GraduationCap } from "lucide-react";
import { CoursesCatalog } from "@/components/courses/courses-catalog";
import { ConversionCtaBanner } from "@/components/home/cta-banner";
import { listPublishedCourses } from "@/services/courses.service";
import { getPublicSiteShell } from "@/services/public-content.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Courses & Learning Tracks",
  description: "Structured, module-by-module courses and interactive lessons.",
};

export default async function CoursesPage() {
  const [shell, courses] = await Promise.all([getPublicSiteShell(), listPublishedCourses()]);

  return (
    <div className="space-y-12 pb-12">
      <section className="border-b border-border bg-gradient-to-r from-[#FF671F]/10 via-background to-[#046A38]/10 py-12">
        <div className="mx-auto max-w-6xl space-y-3 px-4 sm:px-6">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#06038D] px-3 py-1 text-xs font-semibold text-white">
            <GraduationCap className="h-3.5 w-3.5 text-[#FF671F]" />
            Academy &amp; Guided Tracks
          </span>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Structured Courses &amp; Playbooks
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
            Step-by-step curriculum tracks built by the {shell.siteName} team with lesson progress
            tracking, video walkthroughs, and curated reading.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <CoursesCatalog courses={courses} />
      </section>

      <ConversionCtaBanner variant="mid-page" siteName={shell.siteName} />
    </div>
  );
}
