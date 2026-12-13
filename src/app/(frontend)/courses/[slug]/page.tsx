import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOpen, Clock, GraduationCap } from "lucide-react";
import { CourseCurriculumPlayer } from "@/components/courses/course-curriculum-player";
import { Badge } from "@/components/ui/badge";
import { getPublishedCourseBySlug } from "@/services/courses.service";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const course = await getPublishedCourseBySlug(slug);
  if (!course) return { title: "Course Not Found" };
  return {
    title: course.seoTitle || course.title,
    description: course.seoDescription || course.subtitle || course.description,
  };
}

export default async function SingleCoursePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const course = await getPublishedCourseBySlug(slug);
  if (!course) notFound();

  return (
    <div className="space-y-10 pb-14">
      <section className="border-b border-border bg-gradient-to-r from-[#06038D] via-[#10147a] to-[#046A38] py-12 text-white">
        <div className="mx-auto max-w-6xl space-y-4 px-4 sm:px-6">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Link href="/courses" className="text-white/80 hover:text-white hover:underline">
              Courses
            </Link>
            <span className="text-white/50">/</span>
            <span className="font-medium text-[#FF671F]">{course.title}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge className="bg-[#FF671F] text-white">{course.priceLabel}</Badge>
            <Badge variant="secondary" className="capitalize">
              {course.level}
            </Badge>
            {course.category ? (
              <Badge variant="outline" className="border-white/30 text-white">
                {course.category.name}
              </Badge>
            ) : null}
          </div>

          <h1 className="max-w-3xl text-3xl font-bold tracking-tight sm:text-4xl">
            {course.title}
          </h1>
          {course.subtitle ? (
            <p className="max-w-2xl text-base text-white/85">{course.subtitle}</p>
          ) : null}

          <div className="flex flex-wrap items-center gap-5 pt-2 text-xs text-white/85">
            <span className="inline-flex items-center gap-1.5">
              <GraduationCap className="h-4 w-4 text-[#FF671F]" />
              {course.moduleCount} modules
            </span>
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="h-4 w-4 text-[#FF671F]" />
              {course.lessonCount} lessons
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-emerald-300" />
              {Math.max(1, Math.round(course.totalMinutes / 60))}h {course.totalMinutes % 60}m total
            </span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <CourseCurriculumPlayer course={course} />
      </section>
    </div>
  );
}
