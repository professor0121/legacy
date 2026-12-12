import { z } from "zod";

export const uuidSchema = z.string().uuid();

export const slugSchema = z
  .string()
  .min(1, "Slug is required")
  .max(180)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must contain lowercase letters, numbers, and hyphens");

export const isoDateSchema = z.string().datetime({ offset: true }).or(z.string().min(1));

export const contentStatusSchema = z.enum(["draft", "published", "scheduled", "archived"]);
export type ContentStatus = z.infer<typeof contentStatusSchema>;

export const taxonomyStatusSchema = z.enum(["active", "archived"]);
export type TaxonomyStatus = z.infer<typeof taxonomyStatusSchema>;

export const visibilitySchema = z.enum(["public", "private", "unlisted"]);
export type ContentVisibility = z.infer<typeof visibilitySchema>;

export function parseJsonStringArray(raw: string | string[] | undefined): string[] {
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item).trim()).filter(Boolean);
  }
  if (!raw || !raw.trim()) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.map((item) => String(item).trim()).filter(Boolean);
    }
    return [];
  } catch {
    return raw
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }
}

export function serializeJsonStringArray(items: string[]): string {
  return JSON.stringify(Array.from(new Set(items.map((i) => i.trim()).filter(Boolean))));
}

export function parseSheetBoolean(raw: string | boolean | undefined, fallback = false): boolean {
  if (typeof raw === "boolean") return raw;
  if (!raw) return fallback;
  const normalized = raw.trim().toLowerCase();
  if (normalized === "true" || normalized === "1" || normalized === "yes") return true;
  if (normalized === "false" || normalized === "0" || normalized === "no") return false;
  return fallback;
}

export function parseSheetInt(raw: string | number | undefined, fallback = 0): number {
  if (typeof raw === "number" && Number.isFinite(raw)) return Math.trunc(raw);
  if (typeof raw === "string" && raw.trim() !== "") {
    const parsed = Number.parseInt(raw, 10);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}
