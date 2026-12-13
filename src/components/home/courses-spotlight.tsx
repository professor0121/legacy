import { ArrowRight, BookOpen, Clock, GraduationCap } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import type { PublicCourseSummary } from "@/services/courses.service";

export function CoursesSpotlight({ courses }: { courses: PublicCourseSummary[] }) {
  if (courses.length === 0) return null;

  return (
    <section className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#FF671F]">
            <GraduationCap className="h-4 w-4" />
            Structured Learning
          </span>
          <h2 className="text-2xl font-bold tracking-tight">Featured Courses &amp; Academies</h2>
        </div>
        <Link href="/courses" className="text-sm font-medium text-primary hover:underline">
          Browse all courses →
        </Link>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {courses.slice(0, 3).map((course) => (
          <Card
            key={course.id}
            className="flex flex-col overflow-hidden border-t-4 border-t-[#06038D] transition-shadow hover:shadow-md"
          >
            <CardHeader className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Badge className="bg-[#046A38] text-white capitalize">{course.level}</Badge>
                <span className="rounded-full bg-[#FF671F]/15 px-2.5 py-0.5 text-xs font-semibold text-[#FF671F]">
                  {course.priceLabel}
                </span>
              </div>
              <Link
                href={`/courses/${course.slug}`}
                className="text-lg font-bold leading-snug hover:text-primary"
              >
                {course.title}
              </Link>
            </CardHeader>
            <CardContent className="flex-1">
              <p className="line-clamp-2 text-sm text-muted-foreground">
                {course.subtitle || course.description}
              </p>
            </CardContent>
            <CardFooter className="flex items-center justify-between border-t border-border/60 pt-3 text-xs text-muted-foreground">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <BookOpen className="h-3.5 w-3.5" />
                  {course.lessonCount} lessons
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {course.totalMinutes}m
                </span>
              </div>
              <Link
                href={`/courses/${course.slug}`}
                className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
              >
                Enroll
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </CardFooter>
          </Card>
        ))}
      </div>
    </section>
  );
}
