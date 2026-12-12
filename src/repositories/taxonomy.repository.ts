import "server-only";
import { randomUUID } from "node:crypto";
import {
  BaseSheetRepository,
  DuplicateSlugError,
  type RepositoryQueryOptions,
  type SheetRowObject,
} from "@/repositories/base.repository";
import { parseSheetInt } from "@/schemas/google-record.schema";
import {
  categoryRecordSchema,
  createCategoryInputSchema,
  createTagInputSchema,
  tagRecordSchema,
  type CategoryRecord,
  type CreateCategoryInput,
  type CreateTagInput,
  type TagRecord,
  type UpdateCategoryInput,
  type UpdateTagInput,
} from "@/schemas/taxonomy.schema";

export class CategoriesRepository extends BaseSheetRepository<CategoryRecord> {
  constructor() {
    super("Categories", { usePublicCache: true });
  }

  protected fromRowMap(row: SheetRowObject): CategoryRecord {
    return categoryRecordSchema.parse({
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description ?? "",
      parentCategoryId: row.parentCategoryId ?? "",
      mediaId: row.mediaId ?? "",
      seoTitle: row.seoTitle ?? "",
      seoDescription: row.seoDescription ?? "",
      status: row.status || "active",
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      version: parseSheetInt(row.version, 1),
    });
  }

  protected toRowMap(record: CategoryRecord): Record<string, string | number | boolean> {
    return {
      id: record.id,
      name: record.name,
      slug: record.slug,
      description: record.description,
      parentCategoryId: record.parentCategoryId,
      mediaId: record.mediaId,
      seoTitle: record.seoTitle,
      seoDescription: record.seoDescription,
      status: record.status,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      version: record.version,
    };
  }

  public async findBySlug(
    slug: string,
    options: RepositoryQueryOptions = {}
  ): Promise<CategoryRecord | null> {
    const items = await this.listAll(options);
    return items.find((item) => item.slug === slug) ?? null;
  }

  public async create(
    input: CreateCategoryInput,
    spreadsheetId?: string
  ): Promise<CategoryRecord> {
    const parsed = createCategoryInputSchema.parse(input);
    const existing = await this.listAll({ bypassCache: true, spreadsheetId });
    if (existing.some((item) => item.slug === parsed.slug)) {
      throw new DuplicateSlugError("Categories", parsed.slug);
    }

    const now = new Date().toISOString();
    const record = categoryRecordSchema.parse({
      ...parsed,
      id: randomUUID(),
      createdAt: now,
      updatedAt: now,
      version: 1,
    });

    return this.insertRecord(record, spreadsheetId);
  }

  public async update(
    id: string,
    input: UpdateCategoryInput,
    spreadsheetId?: string
  ): Promise<CategoryRecord> {
    if (input.slug) {
      const existing = await this.listAll({ bypassCache: true, spreadsheetId });
      if (existing.some((item) => item.slug === input.slug && item.id !== id)) {
        throw new DuplicateSlugError("Categories", input.slug);
      }
    }

    return this.updateRecordWithOptimisticLock(
      id,
      input.expectedVersion,
      (current) =>
        categoryRecordSchema.parse({
          ...current,
          ...input,
          id: current.id,
          createdAt: current.createdAt,
          updatedAt: new Date().toISOString(),
          version: current.version + 1,
        }),
      spreadsheetId
    );
  }
}

export class TagsRepository extends BaseSheetRepository<TagRecord> {
  constructor() {
    super("Tags", { usePublicCache: true });
  }

  protected fromRowMap(row: SheetRowObject): TagRecord {
    return tagRecordSchema.parse({
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description ?? "",
      seoTitle: row.seoTitle ?? "",
      seoDescription: row.seoDescription ?? "",
      status: row.status || "active",
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      version: parseSheetInt(row.version, 1),
    });
  }

  protected toRowMap(record: TagRecord): Record<string, string | number | boolean> {
    return {
      id: record.id,
      name: record.name,
      slug: record.slug,
      description: record.description,
      seoTitle: record.seoTitle,
      seoDescription: record.seoDescription,
      status: record.status,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      version: record.version,
    };
  }

  public async findBySlug(
    slug: string,
    options: RepositoryQueryOptions = {}
  ): Promise<TagRecord | null> {
    const items = await this.listAll(options);
    return items.find((item) => item.slug === slug) ?? null;
  }

  public async create(
    input: CreateTagInput,
    spreadsheetId?: string
  ): Promise<TagRecord> {
    const parsed = createTagInputSchema.parse(input);
    const existing = await this.listAll({ bypassCache: true, spreadsheetId });
    if (existing.some((item) => item.slug === parsed.slug)) {
      throw new DuplicateSlugError("Tags", parsed.slug);
    }

    const now = new Date().toISOString();
    const record = tagRecordSchema.parse({
      ...parsed,
      id: randomUUID(),
      createdAt: now,
      updatedAt: now,
      version: 1,
    });

    return this.insertRecord(record, spreadsheetId);
  }

  public async update(
    id: string,
    input: UpdateTagInput,
    spreadsheetId?: string
  ): Promise<TagRecord> {
    if (input.slug) {
      const existing = await this.listAll({ bypassCache: true, spreadsheetId });
      if (existing.some((item) => item.slug === input.slug && item.id !== id)) {
        throw new DuplicateSlugError("Tags", input.slug);
      }
    }

    return this.updateRecordWithOptimisticLock(
      id,
      input.expectedVersion,
      (current) =>
        tagRecordSchema.parse({
          ...current,
          ...input,
          id: current.id,
          createdAt: current.createdAt,
          updatedAt: new Date().toISOString(),
          version: current.version + 1,
        }),
      spreadsheetId
    );
  }
}

export const categoriesRepository = new CategoriesRepository();
export const tagsRepository = new TagsRepository();
