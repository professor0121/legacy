"use client";

import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  PlayCircle,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { CourseLesson } from "@/schemas/course.schema";
import type { PublicCourseSummary } from "@/services/courses.service";

function getSafeVideoEmbed(url: string): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes("youtube.com") && parsed.searchParams.get("v")) {
      return `https://www.youtube.com/embed/${parsed.searchParams.get("v")}`;
    }
    if (parsed.hostname === "youtu.be" && parsed.pathname.length > 1) {
      return `https://www.youtube.com/embed/${parsed.pathname.slice(1)}`;
    }
    if (parsed.hostname.includes("vimeo.com") && /^\/\d+$/.test(parsed.pathname)) {
      return `https://player.vimeo.com/video${parsed.pathname}`;
    }
    return null;
  } catch {
    return null;
  }
}

export function CourseCurriculumPlayer({ course }: { course: PublicCourseSummary }) {
  const allLessons = useMemo(
    () =>
      course.modules.flatMap((m) =>
        m.lessons.map((l) => ({ moduleTitle: m.title, lesson: l }))
      ),
    [course.modules]
  );

  const [activeLessonId, setActiveLessonId] = useState<string>(allLessons[0]?.lesson.id ?? "");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [goal, setGoal] = useState("");
  const [enrollStatus, setEnrollStatus] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );
  const [enrolling, setEnrolling] = useState(false);

  const storageKey = `wp_course_progress_${course.id}`;

  const progressJson = useSyncExternalStore(
    (onStoreChange) => {
      const handler = () => onStoreChange();
      window.addEventListener("storage", handler);
      window.addEventListener("wp-course-progress", handler);
      return () => {
        window.removeEventListener("storage", handler);
        window.removeEventListener("wp-course-progress", handler);
      };
    },
    () => {
      try {
        return window.localStorage.getItem(storageKey) ?? "[]";
      } catch {
        return "[]";
      }
    },
    () => "[]"
  );

  const completedIds = useMemo(() => {
    try {
      const parsed = JSON.parse(progressJson) as unknown;
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
    } catch {
      return [];
    }
  }, [progressJson]);

  const toggleCompleted = (lessonId: string) => {
    const next = completedIds.includes(lessonId)
      ? completedIds.filter((id) => id !== lessonId)
      : [...completedIds, lessonId];
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
      window.dispatchEvent(new Event("wp-course-progress"));
    } catch {
      // ignore storage failure
    }
  };

  const activeEntry =
    allLessons.find((item) => item.lesson.id === activeLessonId) ?? allLessons[0] ?? null;
  const activeLesson: CourseLesson | null = activeEntry?.lesson ?? null;
  const progressPct =
    allLessons.length > 0 ? Math.round((completedIds.length / allLessons.length) * 100) : 0;

  async function handleEnroll(e: React.FormEvent) {
    e.preventDefault();
    setEnrolling(true);
    setEnrollStatus(null);
    try {
      const res = await fetch("/api/courses/enroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courseId: course.id, name, email, goal }),
      });
      const json = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setEnrollStatus({ type: "error", text: json.error ?? "Unable to enroll right now." });
      } else {
        setName("");
        setEmail("");
        setGoal("");
        setEnrollStatus({
          type: "success",
          text: json.message ?? "Enrolled successfully!",
        });
      }
    } catch {
      setEnrollStatus({ type: "error", text: "Network error while enrolling." });
    } finally {
      setEnrolling(false);
    }
  }

  const embedUrl = activeLesson ? getSafeVideoEmbed(activeLesson.videoUrl) : null;

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      {/* Left 8 cols: Active Lesson Workspace & Outcomes */}
      <div className="space-y-8 lg:col-span-8">
        {activeLesson ? (
          <Card className="overflow-hidden border-2 border-[#06038D]/15">
            <CardHeader className="border-b border-border bg-muted/40">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#FF671F]">
                    {activeEntry?.moduleTitle}
                  </p>
                  <CardTitle className="text-xl">{activeLesson.title}</CardTitle>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => toggleCompleted(activeLesson.id)}
                  className={
                    completedIds.includes(activeLesson.id)
                      ? "bg-[#046A38] text-white hover:bg-[#046A38]/90"
                      : "bg-[#06038D] text-white hover:bg-[#06038D]/90"
                  }
                >
                  {completedIds.includes(activeLesson.id) ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      Completed
                    </>
                  ) : (
                    <>
                      <Circle className="h-4 w-4" />
                      Mark Complete
                    </>
                  )}
                </Button>
              </div>
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {activeLesson.durationMinutes} min lesson
                </span>
                {activeLesson.isFreePreview ? (
                  <Badge variant="secondary">Free Preview</Badge>
                ) : null}
              </div>
            </CardHeader>

            <CardContent className="space-y-5 p-6">
              {embedUrl ? (
                <div className="aspect-video overflow-hidden rounded-xl border border-border">
                  <iframe
                    src={embedUrl}
                    title={activeLesson.title}
                    allowFullScreen
                    className="h-full w-full"
                  />
                </div>
              ) : null}

              {activeLesson.summary ? (
                <p className="text-sm font-medium text-foreground">{activeLesson.summary}</p>
              ) : null}

              {activeLesson.content ? (
                <div className="whitespace-pre-wrap rounded-xl border border-border/70 bg-muted/30 p-5 text-sm leading-7 text-foreground/90">
                  {activeLesson.content}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Review the attached reference material and mark this lesson complete to track
                  your progress.
                </p>
              )}

              {activeLesson.linkedPostSlug ? (
                <div className="flex items-center justify-between gap-4 rounded-xl border border-[#06038D]/20 bg-[#06038D]/5 p-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#06038D] dark:text-[#FF671F]">
                      Companion Deep-Dive Guide
                    </p>
                    <p className="text-sm font-medium">Read the companion article for this lesson</p>
                  </div>
                  <Link
                    href={`/posts/${activeLesson.linkedPostSlug}`}
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md bg-[#06038D] px-4 text-xs font-medium text-white hover:bg-[#06038D]/90"
                  >
                    Open Guide
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ) : null}
            </CardContent>
          </Card>
        ) : null}

        {/* Syllabus Accordion / List */}
        <div className="space-y-4">
          <h2 className="text-xl font-bold tracking-tight">Course Syllabus</h2>
          {course.modules.map((mod, mIdx) => (
            <Card key={mod.id}>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">
                  Module {mIdx + 1}: {mod.title}
                </CardTitle>
                {mod.description ? <CardDescription>{mod.description}</CardDescription> : null}
              </CardHeader>
              <CardContent className="divide-y divide-border/60 pt-0">
                {mod.lessons.map((les) => {
                  const isActive = activeLesson?.id === les.id;
                  const isDone = completedIds.includes(les.id);
                  return (
                    <button
                      key={les.id}
                      type="button"
                      onClick={() => setActiveLessonId(les.id)}
                      className={`flex w-full items-center justify-between gap-3 py-3 text-left text-sm transition-colors hover:text-primary ${
                        isActive ? "font-semibold text-primary" : ""
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        {isDone ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#046A38]" />
                        ) : (
                          <PlayCircle className="h-4 w-4 shrink-0 text-[#FF671F]" />
                        )}
                        <span>{les.title}</span>
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {les.durationMinutes}m
                      </span>
                    </button>
                  );
                })}
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Learning Outcomes & Prerequisites */}
        {(course.outcomes.length > 0 || course.prerequisites.length > 0) ? (
          <div className="grid gap-6 sm:grid-cols-2">
            {course.outcomes.length > 0 ? (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">What You&apos;ll Learn</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {course.outcomes.map((item, i) => (
                    <p key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#046A38]" />
                      <span>{item}</span>
                    </p>
                  ))}
                </CardContent>
              </Card>
            ) : null}

            {course.prerequisites.length > 0 ? (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Prerequisites</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm text-muted-foreground">
                  {course.prerequisites.map((item, i) => (
                    <p key={i} className="flex items-start gap-2">
                      <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-[#FF671F]" />
                      <span>{item}</span>
                    </p>
                  ))}
                </CardContent>
              </Card>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Right 4 cols: Progress + Enrollment CTA + Instructor */}
      <aside className="space-y-6 lg:col-span-4">
        <Card className="border-t-4 border-t-[#FF671F]">
          <CardHeader>
            <CardTitle className="flex items-center justify-between text-base">
              <span>Your Progress</span>
              <span className="font-mono text-sm text-[#046A38]">{progressPct}%</span>
            </CardTitle>
            <CardDescription>
              {completedIds.length} of {allLessons.length} lessons completed
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-[#046A38] transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            {course.certificateIncluded ? (
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Award className="h-4 w-4 text-[#FF671F]" />
                Completion record available on finishing all modules
              </p>
            ) : null}
          </CardContent>
        </Card>

        <Card className="border-t-4 border-t-[#06038D]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-[#FF671F]" />
              Enroll &amp; Track Progress
            </CardTitle>
            <CardDescription>
              Register to receive syllabus updates, companion sheets, and completion tracking.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleEnroll} className="space-y-3">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your Full Name"
                aria-label="Learner Name"
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Your Email"
                aria-label="Learner Email"
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              />
              <input
                type="text"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="Learning goal (optional)"
                aria-label="Learning Goal"
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              />
              {enrollStatus ? (
                <p
                  className={`rounded border px-3 py-2 text-xs ${
                    enrollStatus.type === "error"
                      ? "border-destructive/40 bg-destructive/10 text-destructive"
                      : "border-[#046A38]/40 bg-[#046A38]/10 text-[#046A38] dark:text-emerald-300"
                  }`}
                >
                  {enrollStatus.text}
                </p>
              ) : null}
              <Button
                type="submit"
                disabled={enrolling}
                className="w-full bg-[#FF671F] text-white hover:bg-[#FF671F]/90"
              >
                {enrolling ? "Enrolling..." : `Enroll (${course.priceLabel})`}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Instructor</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Link
              href={`/authors/${course.instructor.id}`}
              className="font-semibold text-primary hover:underline"
            >
              {course.instructor.displayName}
            </Link>
            <p className="text-xs text-muted-foreground">
              {course.instructor.bio || "Lead educator and contributor sharing tested workflows."}
            </p>
          </CardContent>
        </Card>
      </aside>
    </div>
  );
}
