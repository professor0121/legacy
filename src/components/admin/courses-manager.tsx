"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  ExternalLink,
  GraduationCap,
  ImagePlus,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { MediaPickerDialog } from "@/components/admin/media-picker-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { slugify } from "@/lib/utils";
import type { CourseLesson, CourseModule, CourseRecord } from "@/schemas/course.schema";
import type { CategoryRecord } from "@/schemas/taxonomy.schema";

function newLesson(): CourseLesson {
  return {
    id: `les-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: "New Lesson",
    durationMinutes: 12,
    summary: "",
    content: "",
    linkedPostSlug: "",
    videoUrl: "",
    isFreePreview: true,
  };
}

function newModule(): CourseModule {
  return {
    id: `mod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: "New Module",
    description: "",
    lessons: [newLesson()],
  };
}

export function CoursesManager({
  categories,
  canPublish,
}: {
  categories: CategoryRecord[];
  canPublish: boolean;
}) {
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expectedVersion, setExpectedVersion] = useState<number>(1);

  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [description, setDescription] = useState("");
  const [level, setLevel] = useState<"beginner" | "intermediate" | "advanced">("beginner");
  const [categoryId, setCategoryId] = useState("");
  const [featuredMediaId, setFeaturedMediaId] = useState("");
  const [status, setStatus] = useState<"draft" | "published">("published");
  const [isFeatured, setIsFeatured] = useState(true);
  const [priceLabel, setPriceLabel] = useState("Free");
  const [certificateIncluded, setCertificateIncluded] = useState(true);
  const [outcomesText, setOutcomesText] = useState("");
  const [prerequisitesText, setPrerequisitesText] = useState("");
  const [modules, setModules] = useState<CourseModule[]>([newModule()]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["admin-courses"],
    queryFn: async () => {
      const res = await fetch("/api/admin/courses", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load courses");
      return (await res.json()) as { courses: CourseRecord[] };
    },
  });

  const resetForm = () => {
    setEditingId(null);
    setExpectedVersion(1);
    setTitle("");
    setSlug("");
    setSubtitle("");
    setDescription("");
    setLevel("beginner");
    setCategoryId("");
    setFeaturedMediaId("");
    setStatus(canPublish ? "published" : "draft");
    setIsFeatured(false);
    setPriceLabel("Free");
    setCertificateIncluded(true);
    setOutcomesText("");
    setPrerequisitesText("");
    setModules([newModule()]);
  };

  const loadIntoEditor = (course: CourseRecord) => {
    setEditingId(course.id);
    setExpectedVersion(course.version);
    setTitle(course.title);
    setSlug(course.slug);
    setSubtitle(course.subtitle);
    setDescription(course.description);
    setLevel(course.level);
    setCategoryId(course.categoryId);
    setFeaturedMediaId(course.featuredMediaId);
    setStatus(course.status);
    setIsFeatured(course.isFeatured);
    setPriceLabel(course.priceLabel);
    setCertificateIncluded(course.certificateIncluded);
    setOutcomesText(course.outcomes.join("\n"));
    setPrerequisitesText(course.prerequisites.join("\n"));
    setModules(course.modules.length > 0 ? course.modules : [newModule()]);
    setFeedback(null);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        title: title.trim(),
        slug: slugify(slug.trim() || title),
        subtitle: subtitle.trim(),
        description: description.trim(),
        level,
        categoryId,
        featuredMediaId,
        status: canPublish ? status : "draft",
        isFeatured,
        priceLabel: priceLabel.trim() || "Free",
        certificateIncluded,
        outcomes: outcomesText
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean),
        prerequisites: prerequisitesText
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean),
        modules: modules.map((m) => ({
          ...m,
          title: m.title.trim() || "Module",
          lessons: m.lessons.map((l) => ({
            ...l,
            title: l.title.trim() || "Lesson",
            durationMinutes: Number(l.durationMinutes) || 10,
          })),
        })),
      };

      const res = await fetch(editingId ? `/api/admin/courses/${editingId}` : "/api/admin/courses", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingId ? { ...payload, expectedVersion } : payload),
      });
      const json = (await res.json()) as { course?: CourseRecord; error?: string };
      if (!res.ok || !json.course) throw new Error(json.error ?? "Failed to save course");
      return json.course;
    },
    onSuccess: (saved) => {
      setFeedback({ type: "success", text: `Saved course "${saved.title}" (${saved.status}).` });
      loadIntoEditor(saved);
      void queryClient.invalidateQueries({ queryKey: ["admin-courses"] });
    },
    onError: (err) =>
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save course.",
      }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/courses/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = (await res.json()) as { error?: string };
        throw new Error(json.error ?? "Delete failed");
      }
    },
    onSuccess: (_data, id) => {
      if (editingId === id) resetForm();
      setFeedback({ type: "success", text: "Course deleted." });
      void queryClient.invalidateQueries({ queryKey: ["admin-courses"] });
    },
    onError: (err) =>
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Delete failed",
      }),
  });

  const courses = data?.courses ?? [];

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left list of existing courses */}
      <div className="space-y-4 lg:col-span-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <GraduationCap className="h-4 w-4" />
                Courses ({courses.length})
              </CardTitle>
              <CardDescription>Click a course to edit its syllabus.</CardDescription>
            </div>
            <Button type="button" size="sm" variant="outline" onClick={resetForm}>
              <Plus className="h-4 w-4" />
              New
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {isLoading ? (
              <p className="text-xs text-muted-foreground">Loading courses...</p>
            ) : courses.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No courses created yet. Fill out the builder on the right to publish your first
                course.
              </p>
            ) : (
              courses.map((c) => {
                const lessonCount = c.modules.reduce((acc, m) => acc + m.lessons.length, 0);
                return (
                  <div
                    key={c.id}
                    className={`rounded-lg border p-3 transition-colors ${
                      editingId === c.id ? "border-primary bg-primary/5" : "border-border bg-card"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => loadIntoEditor(c)}
                        className="text-left"
                      >
                        <p className="text-sm font-semibold hover:underline">{c.title}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {c.level} · {c.modules.length} modules · {lessonCount} lessons ·{" "}
                          {c.priceLabel}
                        </p>
                      </button>
                      <div className="flex items-center gap-1">
                        <Badge variant={c.status === "published" ? "success" : "secondary"}>
                          {c.status}
                        </Badge>
                        {c.status === "published" ? (
                          <Link
                            href={`/courses/${c.slug}`}
                            target="_blank"
                            className="rounded p-1 text-muted-foreground hover:text-foreground"
                            title="View public course"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Delete course "${c.title}"?`)) {
                              deleteMutation.mutate(c.id);
                            }
                          }}
                          className="rounded p-1 text-destructive hover:bg-destructive/10"
                          title="Delete course"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      {/* Right course & curriculum builder */}
      <div className="space-y-4 lg:col-span-7">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {editingId ? "Edit Course & Curriculum" : "Create New Course"}
            </CardTitle>
            <CardDescription>
              Build structured modules, lessons, video links, and article links.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="font-medium">Course Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (!editingId) setSlug(slugify(e.target.value));
                  }}
                  placeholder="e.g. Complete Technical SEO Mastery"
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="font-medium">URL Slug</label>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(slugify(e.target.value))}
                  placeholder="complete-technical-seo-mastery"
                  className="h-9 w-full rounded-md border border-input bg-background px-3 font-mono text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="font-medium">Subtitle</label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Step-by-step curriculum for modern practitioners"
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="font-medium">Course Overview / Description</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe who this course is for and what learners will build..."
                className="w-full rounded-md border border-input bg-background p-2.5 text-sm"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <div className="space-y-1">
                <label className="font-medium">Level</label>
                <select
                  value={level}
                  onChange={(e) => setLevel(e.target.value as typeof level)}
                  className="h-9 w-full rounded-md border border-input bg-background px-2"
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="font-medium">Category</label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="h-9 w-full rounded-md border border-input bg-background px-2"
                >
                  <option value="">Uncategorized</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="font-medium">Access / Price</label>
                <input
                  type="text"
                  value={priceLabel}
                  onChange={(e) => setPriceLabel(e.target.value)}
                  placeholder="Free"
                  className="h-9 w-full rounded-md border border-input bg-background px-2.5"
                />
              </div>
              <div className="space-y-1">
                <label className="font-medium">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as typeof status)}
                  disabled={!canPublish}
                  className="h-9 w-full rounded-md border border-input bg-background px-2"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                />
                Featured Course
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={certificateIncluded}
                  onChange={(e) => setCertificateIncluded(e.target.checked)}
                />
                Includes completion badge
              </label>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setPickerOpen(true)}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                {featuredMediaId ? "Change Cover Image" : "Select Cover Image"}
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="font-medium">Learning Outcomes (one per line)</label>
                <textarea
                  rows={3}
                  value={outcomesText}
                  onChange={(e) => setOutcomesText(e.target.value)}
                  placeholder="Audit crawl budgets&#10;Build topic clusters"
                  className="w-full rounded-md border border-input bg-background p-2"
                />
              </div>
              <div className="space-y-1">
                <label className="font-medium">Prerequisites (one per line)</label>
                <textarea
                  rows={3}
                  value={prerequisitesText}
                  onChange={(e) => setPrerequisitesText(e.target.value)}
                  placeholder="Basic HTML knowledge"
                  className="w-full rounded-md border border-input bg-background p-2"
                />
              </div>
            </div>

            {/* Modules & Lessons */}
            <div className="space-y-3 border-t border-border pt-4">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-1.5 text-sm font-semibold">
                  <BookOpen className="h-4 w-4" />
                  Curriculum Modules ({modules.length})
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setModules((prev) => [...prev, newModule()])}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Module
                </Button>
              </div>

              {modules.map((mod, mIdx) => (
                <div key={mod.id} className="space-y-2.5 rounded-lg border border-border bg-muted/20 p-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-muted-foreground">M{mIdx + 1}</span>
                    <input
                      type="text"
                      value={mod.title}
                      onChange={(e) => {
                        const next = [...modules];
                        next[mIdx] = { ...mod, title: e.target.value };
                        setModules(next);
                      }}
                      placeholder="Module Title"
                      className="h-8 flex-1 rounded border border-input bg-background px-2.5 font-medium"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setModules((prev) => prev.filter((_, i) => i !== mIdx))}
                      disabled={modules.length <= 1}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>

                  <div className="space-y-2 pl-4">
                    {mod.lessons.map((les, lIdx) => (
                      <div key={les.id} className="space-y-1.5 rounded border border-border bg-background p-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={les.title}
                            onChange={(e) => {
                              const next = [...modules];
                              const nextLessons = [...mod.lessons];
                              nextLessons[lIdx] = { ...les, title: e.target.value };
                              next[mIdx] = { ...mod, lessons: nextLessons };
                              setModules(next);
                            }}
                            placeholder="Lesson Title"
                            className="h-8 flex-1 rounded border border-input bg-background px-2"
                          />
                          <input
                            type="number"
                            min={1}
                            value={les.durationMinutes}
                            onChange={(e) => {
                              const next = [...modules];
                              const nextLessons = [...mod.lessons];
                              nextLessons[lIdx] = {
                                ...les,
                                durationMinutes: Number(e.target.value) || 10,
                              };
                              next[mIdx] = { ...mod, lessons: nextLessons };
                              setModules(next);
                            }}
                            className="h-8 w-20 rounded border border-input bg-background px-2"
                            title="Duration in minutes"
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              const next = [...modules];
                              next[mIdx] = {
                                ...mod,
                                lessons: mod.lessons.filter((_, i) => i !== lIdx),
                              };
                              setModules(next);
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <input
                            type="text"
                            value={les.videoUrl}
                            onChange={(e) => {
                              const next = [...modules];
                              const nextLessons = [...mod.lessons];
                              nextLessons[lIdx] = { ...les, videoUrl: e.target.value };
                              next[mIdx] = { ...mod, lessons: nextLessons };
                              setModules(next);
                            }}
                            placeholder="Optional Video URL (YouTube / Vimeo)"
                            className="h-8 rounded border border-input bg-background px-2"
                          />
                          <input
                            type="text"
                            value={les.linkedPostSlug}
                            onChange={(e) => {
                              const next = [...modules];
                              const nextLessons = [...mod.lessons];
                              nextLessons[lIdx] = { ...les, linkedPostSlug: e.target.value };
                              next[mIdx] = { ...mod, lessons: nextLessons };
                              setModules(next);
                            }}
                            placeholder="Optional Linked Post Slug"
                            className="h-8 rounded border border-input bg-background px-2"
                          />
                        </div>
                        <textarea
                          rows={2}
                          value={les.content}
                          onChange={(e) => {
                            const next = [...modules];
                            const nextLessons = [...mod.lessons];
                            nextLessons[lIdx] = { ...les, content: e.target.value };
                            next[mIdx] = { ...mod, lessons: nextLessons };
                            setModules(next);
                          }}
                          placeholder="Lesson notes / instructions..."
                          className="w-full rounded border border-input bg-background p-2"
                        />
                      </div>
                    ))}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const next = [...modules];
                        next[mIdx] = { ...mod, lessons: [...mod.lessons, newLesson()] };
                        setModules(next);
                      }}
                    >
                      <Plus className="h-3 w-3" />
                      Add Lesson
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            {feedback ? (
              <div
                className={
                  feedback.type === "error"
                    ? "rounded border border-destructive/40 bg-destructive/10 px-3 py-2 text-destructive"
                    : "rounded border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-emerald-700 dark:text-emerald-300"
                }
              >
                {feedback.text}
              </div>
            ) : null}

            <Button
              type="button"
              disabled={saveMutation.isPending || !title.trim()}
              onClick={() => saveMutation.mutate()}
              className="gap-2"
            >
              <Save className="h-4 w-4" />
              {saveMutation.isPending ? "Saving..." : editingId ? "Save Course Changes" : "Create Course"}
            </Button>
          </CardContent>
        </Card>
      </div>

      <MediaPickerDialog
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        filterType="image"
        title="Select Course Cover Image"
        onSelect={(item) => setFeaturedMediaId(item.id)}
      />
    </div>
  );
}
