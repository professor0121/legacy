import { describe, expect, it } from "vitest";
import {
  courseEnrollmentSchema,
  courseRecordSchema,
  createCourseInputSchema,
} from "@/schemas/course.schema";

describe("Courses schemas & curriculum validation", () => {
  it("validates structured course with modules and lessons", () => {
    const input = createCourseInputSchema.parse({
      title: "Technical SEO Foundations",
      slug: "technical-seo-foundations",
      subtitle: "Master crawling, indexing, and structured data.",
      level: "intermediate",
      status: "published",
      priceLabel: "Free",
      outcomes: ["Audit site architecture", "Implement JSON-LD cleanly"],
      modules: [
        {
          id: "mod-1",
          title: "Crawling & Indexing",
          description: "How search engines discover pages.",
          lessons: [
            {
              id: "les-1",
              title: "Sitemaps & Robots.txt",
              durationMinutes: 15,
              summary: "Control crawl budget effectively.",
              content: "Lesson guide content...",
              isFreePreview: true,
            },
          ],
        },
      ],
    });

    expect(input.modules).toHaveLength(1);
    expect(input.modules?.[0]?.lessons[0]?.durationMinutes).toBe(15);

    const invalid = courseRecordSchema.safeParse({
      id: "not-a-uuid",
      title: "X",
      slug: "Invalid Slug!",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    });
    expect(invalid.success).toBe(false);
  });

  it("validates course enrollment payloads", () => {
    const ok = courseEnrollmentSchema.safeParse({
      courseId: "550e8400-e29b-41d4-a716-446655440000",
      name: "Asha Reader",
      email: "asha@example.com",
      goal: "Improve organic growth",
    });
    expect(ok.success).toBe(true);

    const badEmail = courseEnrollmentSchema.safeParse({
      courseId: "550e8400-e29b-41d4-a716-446655440000",
      name: "Asha",
      email: "invalid-email",
    });
    expect(badEmail.success).toBe(false);
  });
});
