import "server-only";
import { randomUUID } from "node:crypto";
import {
  BaseSheetRepository,
  DuplicateSlugError,
  type RepositoryQueryOptions,
  type SheetRowObject,
} from "@/repositories/base.repository";
import { parseSheetBoolean, parseSheetInt } from "@/schemas/google-record.schema";
import {
  createPageInputSchema,
  pageRecordSchema,
  type CreatePageInput,
  type PageRecord,
  type UpdatePageInput,
} from "@/schemas/page.schema";

export class PagesRepository extends BaseSheetRepository<PageRecord> {
  constructor() {
    super("Pages", { usePublicCache: true });
  }

  protected fromRowMap(row: SheetRowObject): PageRecord {
    return pageRecordSchema.parse({
      id: row.id,
      title: row.title,
      slug: row.slug,
      contentDocId: row.contentDocId,
      featuredMediaId: row.featuredMediaId ?? "",
      parentPageId: row.parentPageId ?? "",
      template: row.template || "default",
      menuOrder: parseSheetInt(row.menuOrder, 0),
      status: row.status || "draft",
      authorId: row.authorId,
      publishedAt: row.publishedAt ?? "",
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      canonicalUrl: row.canonicalUrl ?? "",
      seoTitle: row.seoTitle ?? "",
      seoDescription: row.seoDescription ?? "",
      ogMediaId: row.ogMediaId ?? "",
      robotsIndex: parseSheetBoolean(row.robotsIndex, true),
      robotsFollow: parseSheetBoolean(row.robotsFollow, true),
      version: parseSheetInt(row.version, 1),
    });
  }

  protected toRowMap(record: PageRecord): Record<string, string | number | boolean> {
    return {
      id: record.id,
      title: record.title,
      slug: record.slug,
      contentDocId: record.contentDocId,
      featuredMediaId: record.featuredMediaId,
      parentPageId: record.parentPageId,
      template: record.template,
      menuOrder: record.menuOrder,
      status: record.status,
      authorId: record.authorId,
      publishedAt: record.publishedAt,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      canonicalUrl: record.canonicalUrl,
      seoTitle: record.seoTitle,
      seoDescription: record.seoDescription,
      ogMediaId: record.ogMediaId,
      robotsIndex: record.robotsIndex,
      robotsFollow: record.robotsFollow,
      version: record.version,
    };
  }

  public async findBySlug(
    slug: string,
    options: RepositoryQueryOptions = {}
  ): Promise<PageRecord | null> {
    const pages = await this.listAll(options);
    return pages.find((p) => p.slug === slug) ?? null;
  }

  public async create(
    input: CreatePageInput,
    spreadsheetId?: string
  ): Promise<PageRecord> {
    const parsed = createPageInputSchema.parse(input);
    const existing = await this.listAll({ bypassCache: true, spreadsheetId });
    if (existing.some((p) => p.slug === parsed.slug)) {
      throw new DuplicateSlugError("Pages", parsed.slug);
    }

    const now = new Date().toISOString();
    const record = pageRecordSchema.parse({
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
    input: UpdatePageInput,
    spreadsheetId?: string
  ): Promise<PageRecord> {
    if (input.slug) {
      const existing = await this.listAll({ bypassCache: true, spreadsheetId });
      if (existing.some((p) => p.slug === input.slug && p.id !== id)) {
        throw new DuplicateSlugError("Pages", input.slug);
      }
    }

    return this.updateRecordWithOptimisticLock(
      id,
      input.expectedVersion,
      (current) =>
        pageRecordSchema.parse({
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

export const pagesRepository = new PagesRepository();
