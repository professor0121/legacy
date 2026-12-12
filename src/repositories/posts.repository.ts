import "server-only";
import { randomUUID } from "node:crypto";
import {
  BaseSheetRepository,
  DuplicateSlugError,
  type RepositoryQueryOptions,
  type SheetRowObject,
} from "@/repositories/base.repository";
import {
  parseJsonStringArray,
  parseSheetBoolean,
  parseSheetInt,
  serializeJsonStringArray,
} from "@/schemas/google-record.schema";
import {
  createPostInputSchema,
  postRecordSchema,
  type CreatePostInput,
  type PostRecord,
  type UpdatePostInput,
} from "@/schemas/post.schema";

export class PostsRepository extends BaseSheetRepository<PostRecord> {
  constructor() {
    super("Posts", { usePublicCache: true });
  }

  protected fromRowMap(row: SheetRowObject): PostRecord {
    return postRecordSchema.parse({
      id: row.id,
      title: row.title,
      slug: row.slug,
      excerpt: row.excerpt ?? "",
      contentDocId: row.contentDocId,
      featuredMediaId: row.featuredMediaId ?? "",
      galleryMediaIds: parseJsonStringArray(row.galleryMediaIds),
      categoryIds: parseJsonStringArray(row.categoryIds),
      tagIds: parseJsonStringArray(row.tagIds),
      authorId: row.authorId,
      status: row.status || "draft",
      visibility: row.visibility || "public",
      publishedAt: row.publishedAt ?? "",
      scheduledAt: row.scheduledAt ?? "",
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      readingTime: parseSheetInt(row.readingTime, 1),
      allowComments: parseSheetBoolean(row.allowComments, true),
      isFeatured: parseSheetBoolean(row.isFeatured, false),
      canonicalUrl: row.canonicalUrl ?? "",
      seoTitle: row.seoTitle ?? "",
      seoDescription: row.seoDescription ?? "",
      seoKeywords: row.seoKeywords ?? "",
      ogMediaId: row.ogMediaId ?? "",
      robotsIndex: parseSheetBoolean(row.robotsIndex, true),
      robotsFollow: parseSheetBoolean(row.robotsFollow, true),
      structuredDataJson: row.structuredDataJson ?? "",
      version: parseSheetInt(row.version, 1),
    });
  }

  protected toRowMap(record: PostRecord): Record<string, string | number | boolean> {
    return {
      id: record.id,
      title: record.title,
      slug: record.slug,
      excerpt: record.excerpt,
      contentDocId: record.contentDocId,
      featuredMediaId: record.featuredMediaId,
      galleryMediaIds: serializeJsonStringArray(record.galleryMediaIds),
      categoryIds: serializeJsonStringArray(record.categoryIds),
      tagIds: serializeJsonStringArray(record.tagIds),
      authorId: record.authorId,
      status: record.status,
      visibility: record.visibility,
      publishedAt: record.publishedAt,
      scheduledAt: record.scheduledAt,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      readingTime: record.readingTime,
      allowComments: record.allowComments,
      isFeatured: record.isFeatured,
      canonicalUrl: record.canonicalUrl,
      seoTitle: record.seoTitle,
      seoDescription: record.seoDescription,
      seoKeywords: record.seoKeywords,
      ogMediaId: record.ogMediaId,
      robotsIndex: record.robotsIndex,
      robotsFollow: record.robotsFollow,
      structuredDataJson: record.structuredDataJson,
      version: record.version,
    };
  }

  public async findBySlug(
    slug: string,
    options: RepositoryQueryOptions = {}
  ): Promise<PostRecord | null> {
    const posts = await this.listAll(options);
    return posts.find((p) => p.slug === slug) ?? null;
  }

  public async listPublished(options: RepositoryQueryOptions = {}): Promise<PostRecord[]> {
    const posts = await this.listAll(options);
    return posts
      .filter((p) => p.status === "published" && p.visibility === "public")
      .sort((a, b) => (b.publishedAt || b.createdAt).localeCompare(a.publishedAt || a.createdAt));
  }

  public async create(
    input: CreatePostInput,
    spreadsheetId?: string
  ): Promise<PostRecord> {
    const parsed = createPostInputSchema.parse(input);
    const existing = await this.listAll({ bypassCache: true, spreadsheetId });
    if (existing.some((p) => p.slug === parsed.slug)) {
      throw new DuplicateSlugError("Posts", parsed.slug);
    }

    const now = new Date().toISOString();
    const record = postRecordSchema.parse({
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
    input: UpdatePostInput,
    spreadsheetId?: string
  ): Promise<PostRecord> {
    if (input.slug) {
      const existing = await this.listAll({ bypassCache: true, spreadsheetId });
      if (existing.some((p) => p.slug === input.slug && p.id !== id)) {
        throw new DuplicateSlugError("Posts", input.slug);
      }
    }

    return this.updateRecordWithOptimisticLock(
      id,
      input.expectedVersion,
      (current) =>
        postRecordSchema.parse({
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

export const postsRepository = new PostsRepository();
