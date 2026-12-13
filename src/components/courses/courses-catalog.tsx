"use client";

import { ArrowRight, Award, BookOpen, Clock, GraduationCap, Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import type { PublicCourseSummary } from "@/services/courses.service";

export function CoursesCatalog({ courses }: { courses: PublicCourseSummary[] }) {
  const [levelFilter, setLevelFilter] = useState<"all" | "beginner" | "intermediate" | "advanced">("all");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return courses.filter((course) => {
      if (levelFilter !== "all" && course.level !== levelFilter) return false;
      if (q) {
        return (
          course.title.toLowerCase().includes(q) ||
          course.subtitle.toLowerCase().includes(q) ||
          course.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [courses, levelFilter, query]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(["all", "beginner", "intermediate", "advanced"] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setLevelFilter(lvl)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium capitalize transition-colors ${
                levelFilter === lvl
                  ? "bg-[#06038D] text-white"
                  : "border border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              {lvl === "all" ? "All Levels" : lvl}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search courses..."
            aria-label="Search courses"
            className="h-9 w-full rounded-md border border-input bg-background pr-3 pl-9 text-xs"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-12 text-center text-sm text-muted-foreground">
          No courses match your filter. Try clearing the search or check back for new tracks.
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((course) => (
            <Card
              key={course.id}
              className="group flex h-full flex-col overflow-hidden transition-all hover:-translate-y-0.5 hover:shadow-md"
            >
              <Link href={`/courses/${course.slug}`} className="relative block aspect-video overflow-hidden bg-muted">
                {course.featuredImageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={course.featuredImageUrl}
                    alt={course.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#06038D] via-[#13199e] to-[#046A38] p-6 text-center text-white">
                    <GraduationCap className="mb-2 h-8 w-8 text-[#FF671F]" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-white/90">
                      {course.category?.name ?? "Structured Course"}
                    </span>
                  </div>
                )}
                <span className="absolute top-3 left-3 rounded-full bg-[#FF671F] px-2.5 py-0.5 text-[11px] font-semibold text-white shadow">
                  {course.priceLabel}
                </span>
                <span className="absolute top-3 right-3 rounded-full bg-[#046A38] px-2.5 py-0.5 text-[11px] font-medium capitalize text-white shadow">
                  {course.level}
                </span>
              </Link>

              <CardHeader className="space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {course.category ? (
                    <Badge variant="secondary">{course.category.name}</Badge>
                  ) : null}
                  {course.certificateIncluded ? (
                    <Badge variant="outline" className="gap-1">
                      <Award className="h-3 w-3 text-[#FF671F]" />
                      Certificate
                    </Badge>
                  ) : null}
                </div>
                <Link
                  href={`/courses/${course.slug}`}
                  className="text-lg font-bold leading-snug tracking-tight group-hover:text-primary"
                >
                  {course.title}
                </Link>
              </CardHeader>

              <CardContent className="flex-1">
                <p className="line-clamp-3 text-sm text-muted-foreground">
                  {course.subtitle || course.description}
                </p>
              </CardContent>

              <CardFooter className="flex items-center justify-between border-t border-border/60 pt-3 text-xs text-muted-foreground">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <BookOpen className="h-3.5 w-3.5 text-[#06038D] dark:text-[#FF671F]" />
                    {course.lessonCount} lessons
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-[#046A38]" />
                    {Math.max(1, Math.round(course.totalMinutes / 60))}h {course.totalMinutes % 60}m
                  </span>
                </div>
                <Link
                  href={`/courses/${course.slug}`}
                  className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                >
                  Start
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
