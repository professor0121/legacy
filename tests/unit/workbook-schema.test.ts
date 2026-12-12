import { describe, expect, it } from "vitest";
import { validateTabHeaders, WORKBOOK_SCHEMA } from "@/lib/google/schema";
import { REQUIRED_SHEET_TABS } from "@/lib/google/workspace.config";
import { postRecordSchema } from "@/schemas/post.schema";
import { userRecordSchema } from "@/schemas/user.schema";

describe("Workbook schema and Zod record validation", () => {
  it("defines schemas for all required Google Sheets tabs", () => {
    for (const tab of REQUIRED_SHEET_TABS) {
      expect(WORKBOOK_SCHEMA[tab]).toBeDefined();
      expect(WORKBOOK_SCHEMA[tab].columns.length).toBeGreaterThan(0);
    }
  });

  it("detects missing and unexpected columns in sheet headers", () => {
    const valid = validateTabHeaders("Tags", [...WORKBOOK_SCHEMA.Tags.columns]);
    expect(valid).toEqual([]);

    const issues = validateTabHeaders("Tags", ["id", "name", "extraColumn"]);
    expect(issues.some((i) => i.issueType === "missing_columns")).toBe(true);
    expect(issues.some((i) => i.issueType === "unexpected_columns")).toBe(true);
  });

  it("validates post slugs and normalizes user emails", () => {
    const invalidPost = postRecordSchema.safeParse({
      id: "550e8400-e29b-41d4-a716-446655440000",
      title: "Bad Slug",
      slug: "Invalid Slug!",
      contentDocId: "doc-1",
      authorId: "550e8400-e29b-41d4-a716-446655440001",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    });
    expect(invalidPost.success).toBe(false);

    const user = userRecordSchema.parse({
      id: "550e8400-e29b-41d4-a716-446655440001",
      email: " Editor@Example.COM ",
      displayName: "Editor",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    });
    expect(user.email).toBe("editor@example.com");
  });
});
