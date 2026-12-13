import "server-only";
import { randomUUID } from "node:crypto";
import { checkGoogleWorkspaceConfig } from "@/config/env";
import { workspacePublicCache } from "@/lib/cache/memory-cache";
import { hasPermission } from "@/lib/auth/rbac";
import { ConcurrencyConflictError } from "@/lib/google/concurrency";
import { slugify } from "@/lib/utils";
import { auditLogsRepository } from "@/repositories/audit-logs.repository";
import { RecordNotFoundError } from "@/repositories/base.repository";
import { notificationsRepository } from "@/repositories/notifications.repository";
import { siteSettingsRepository } from "@/repositories/settings.repository";
import { categoriesRepository } from "@/repositories/taxonomy.repository";
import { usersRepository } from "@/repositories/users.repository";
import {
  courseRecordSchema,
  createCourseInputSchema,
  type CourseRecord,
  type CreateCourseInput,
  type UpdateCourseInput,
} from "@/schemas/course.schema";
import { AuthorizationError } from "@/services/auth.service";
import type { AuthenticatedUserContext } from "@/types/auth";

const COURSES_CATALOG_KEY = "courses_catalog";
const COURSE_ENROLLMENTS_KEY = "course_enrollments";
const COURSES_CACHE_KEY = "public:courses:list";

export interface PublicCourseSummary {
  id: string;
  title: string;
  slug: string;
  subtitle: string;
  description: string;
  level: "beginner" | "intermediate" | "advanced";
  priceLabel: string;
  certificateIncluded: boolean;
  isFeatured: boolean;
  featuredImageUrl: string | null;
  category: { id: string; name: string; slug: string } | null;
  instructor: { id: string; displayName: string; bio: string };
  moduleCount: number;
  lessonCount: number;
  totalMinutes: number;
  prerequisites: string[];
  outcomes: string[];
  modules: CourseRecord["modules"];
  seoTitle: string;
  seoDescription: string;
  updatedAt: string;
}

export interface CourseEnrollmentRecord {
  id: string;
  courseId: string;
  courseTitle: string;
  name: string;
  email: string;
  goal: string;
  enrolledAt: string;
}

async function readRawCourses(): Promise<CourseRecord[]> {
  if (!checkGoogleWorkspaceConfig().configured) return [];
  const stored = await siteSettingsRepository
    .getJson<unknown[]>(COURSES_CATALOG_KEY, { bypassCache: true })
    .catch(() => null);
  if (!Array.isArray(stored)) return [];

  const parsed: CourseRecord[] = [];
  for (const item of stored) {
    const res = courseRecordSchema.safeParse(item);
    if (res.success) {
      parsed.push(res.data);
    }
  }
  return parsed;
}

async function writeRawCourses(courses: CourseRecord[], actorId: string): Promise<void> {
  await siteSettingsRepository.setJson(COURSES_CATALOG_KEY, courses, actorId);
  workspacePublicCache.invalidatePrefix("public:courses:");
}

export async function listAllCoursesForAdmin(ctx: AuthenticatedUserContext): Promise<CourseRecord[]> {
  if (!hasPermission(ctx, "posts", "view")) {
    throw new AuthorizationError(403, "Missing permission posts:view.");
  }
  const courses = await readRawCourses();
  return courses.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getCourseForAdmin(
  ctx: AuthenticatedUserContext,
  id: string
): Promise<CourseRecord> {
  if (!hasPermission(ctx, "posts", "view")) {
    throw new AuthorizationError(403, "Missing permission posts:view.");
  }
  const courses = await readRawCourses();
  const found = courses.find((c) => c.id === id);
  if (!found) {
    throw new RecordNotFoundError("Courses", id);
  }
  return found;
}

export async function createCourse(
  ctx: AuthenticatedUserContext,
  input: CreateCourseInput
): Promise<CourseRecord> {
  if (!hasPermission(ctx, "posts", "create")) {
    throw new AuthorizationError(403, "Missing permission posts:create.");
  }

  const normalizedSlug = slugify(input.slug || input.title);
  const parsed = createCourseInputSchema.parse({
    ...input,
    slug: normalizedSlug,
  });

  if (parsed.status === "published" && !hasPermission(ctx, "posts", "publish")) {
    throw new AuthorizationError(403, "Missing permission posts:publish.");
  }

  const existing = await readRawCourses();
  const slugConflict = existing.some((c) => c.slug === parsed.slug);
  const finalSlug = slugConflict ? `${parsed.slug}-${Date.now().toString().slice(-4)}` : parsed.slug;

  const now = new Date().toISOString();
  const record = courseRecordSchema.parse({
    ...parsed,
    id: randomUUID(),
    slug: finalSlug,
    instructorId: parsed.instructorId || ctx.user.id,
    createdAt: now,
    updatedAt: now,
    version: 1,
  });

  await writeRawCourses([record, ...existing], ctx.user.id);

  await auditLogsRepository
    .recordEvent({
      actorUserId: ctx.user.id,
      action: "COURSE_CREATED",
      entityType: "Courses",
      entityId: record.id,
      summary: `Created course "${record.title}" (${record.status}).`,
      requestId: "",
    })
    .catch(() => undefined);

  return record;
}

export async function updateCourse(
  ctx: AuthenticatedUserContext,
  id: string,
  input: UpdateCourseInput
): Promise<CourseRecord> {
  const existing = await readRawCourses();
  const idx = existing.findIndex((c) => c.id === id);
  if (idx === -1) {
    throw new RecordNotFoundError("Courses", id);
  }

  const current = existing[idx]!;
  if (!hasPermission(ctx, "posts", "edit", current.instructorId || ctx.user.id)) {
    throw new AuthorizationError(403, "Missing permission posts:edit.");
  }

  if (input.status === "published" && current.status !== "published" && !hasPermission(ctx, "posts", "publish")) {
    throw new AuthorizationError(403, "Missing permission posts:publish.");
  }

  if (typeof input.expectedVersion === "number" && input.expectedVersion !== current.version) {
    throw new ConcurrencyConflictError("Courses", id, input.expectedVersion, current.version);
  }

  const nextSlug = input.slug ? slugify(input.slug) : current.slug;
  if (existing.some((c) => c.id !== id && c.slug === nextSlug)) {
    throw new Error(`A course with slug "${nextSlug}" already exists.`);
  }

  const updated = courseRecordSchema.parse({
    ...current,
    ...input,
    id: current.id,
    slug: nextSlug,
    createdAt: current.createdAt,
    updatedAt: new Date().toISOString(),
    version: current.version + 1,
  });

  const nextList = [...existing];
  nextList[idx] = updated;
  await writeRawCourses(nextList, ctx.user.id);

  await auditLogsRepository
    .recordEvent({
      actorUserId: ctx.user.id,
      action: "COURSE_UPDATED",
      entityType: "Courses",
      entityId: updated.id,
      summary: `Updated course "${updated.title}" (v${updated.version}, ${updated.status}).`,
      requestId: "",
    })
    .catch(() => undefined);

  return updated;
}

export async function deleteCourse(ctx: AuthenticatedUserContext, id: string): Promise<void> {
  const existing = await readRawCourses();
  const target = existing.find((c) => c.id === id);
  if (!target) {
    throw new RecordNotFoundError("Courses", id);
  }
  if (!hasPermission(ctx, "posts", "delete", target.instructorId || ctx.user.id)) {
    throw new AuthorizationError(403, "Missing permission posts:delete.");
  }

  const nextList = existing.filter((c) => c.id !== id);
  await writeRawCourses(nextList, ctx.user.id);

  await auditLogsRepository
    .recordEvent({
      actorUserId: ctx.user.id,
      action: "COURSE_DELETED",
      entityType: "Courses",
      entityId: id,
      summary: `Deleted course "${target.title}".`,
      requestId: "",
    })
    .catch(() => undefined);
}

export async function listPublishedCourses(): Promise<PublicCourseSummary[]> {
  if (!checkGoogleWorkspaceConfig().configured) return [];

  const cached = workspacePublicCache.get<PublicCourseSummary[]>(COURSES_CACHE_KEY);
  if (cached) return cached;

  const [courses, categories, users] = await Promise.all([
    readRawCourses(),
    categoriesRepository.listAll().catch(() => []),
    usersRepository.listAll().catch(() => []),
  ]);

  const catMap = new Map(categories.filter((c) => c.status === "active").map((c) => [c.id, c]));
  const userMap = new Map(users.map((u) => [u.id, u]));

  const summaries: PublicCourseSummary[] = courses
    .filter((c) => c.status === "published")
    .sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured) || b.updatedAt.localeCompare(a.updatedAt))
    .map((c) => {
      const cat = c.categoryId ? catMap.get(c.categoryId) : undefined;
      const inst = c.instructorId ? userMap.get(c.instructorId) : undefined;
      const lessons = c.modules.flatMap((m) => m.lessons);
      const totalMinutes = lessons.reduce((sum, l) => sum + (l.durationMinutes || 0), 0);

      return {
        id: c.id,
        title: c.title,
        slug: c.slug,
        subtitle: c.subtitle,
        description: c.description,
        level: c.level,
        priceLabel: c.priceLabel,
        certificateIncluded: c.certificateIncluded,
        isFeatured: c.isFeatured,
        featuredImageUrl: c.featuredMediaId ? `/api/media/${c.featuredMediaId}/file` : null,
        category: cat ? { id: cat.id, name: cat.name, slug: cat.slug } : null,
        instructor: inst
          ? { id: inst.id, displayName: inst.displayName, bio: inst.bio }
          : { id: c.instructorId || "editorial", displayName: "Editorial Instructor", bio: "" },
        moduleCount: c.modules.length,
        lessonCount: lessons.length,
        totalMinutes,
        prerequisites: c.prerequisites,
        outcomes: c.outcomes,
        modules: c.modules,
        seoTitle: c.seoTitle,
        seoDescription: c.seoDescription,
        updatedAt: c.updatedAt,
      };
    });

  workspacePublicCache.set(COURSES_CACHE_KEY, summaries, 60);
  return summaries;
}

export async function getPublishedCourseBySlug(slug: string): Promise<PublicCourseSummary | null> {
  const all = await listPublishedCourses();
  return all.find((c) => c.slug === slug) ?? null;
}

export async function enrollInCourse(input: {
  courseId: string;
  name: string;
  email: string;
  goal: string;
}): Promise<CourseEnrollmentRecord> {
  const courses = await listPublishedCourses();
  const target = courses.find((c) => c.id === input.courseId);
  if (!target) {
    throw new RecordNotFoundError("Courses", input.courseId);
  }

  const enrollment: CourseEnrollmentRecord = {
    id: randomUUID(),
    courseId: target.id,
    courseTitle: target.title,
    name: input.name.trim(),
    email: input.email.trim().toLowerCase(),
    goal: input.goal.trim(),
    enrolledAt: new Date().toISOString(),
  };

  if (checkGoogleWorkspaceConfig().configured) {
    const existing = await siteSettingsRepository
      .getJson<CourseEnrollmentRecord[]>(COURSE_ENROLLMENTS_KEY, { bypassCache: true })
      .catch(() => []);
    const list = Array.isArray(existing) ? existing : [];
    await siteSettingsRepository.setJson(
      COURSE_ENROLLMENTS_KEY,
      [enrollment, ...list].slice(0, 500),
      "public-enrollment"
    );

    const users = await usersRepository.listAll({ bypassCache: true }).catch(() => []);
    await Promise.all(
      users
        .filter((u) => u.status === "active")
        .slice(0, 5)
        .map((u) =>
          notificationsRepository
            .create({
              recipientUserId: u.id,
              type: "course_enrollment",
              title: `Course enrollment: ${target.title}`,
              message: `${enrollment.name} (${enrollment.email}) enrolled.${enrollment.goal ? ` Goal: ${enrollment.goal}` : ""}`,
              targetUrl: "/admin/courses",
            })
            .catch(() => undefined)
        )
    );

    await auditLogsRepository
      .recordEvent({
        actorUserId: "public-learner",
        action: "COURSE_ENROLLED",
        entityType: "Courses",
        entityId: target.id,
        summary: `${enrollment.name} enrolled in "${target.title}".`,
        requestId: "",
      })
      .catch(() => undefined);
  }

  return enrollment;
}
