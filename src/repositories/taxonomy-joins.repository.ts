import "server-only";
import { randomUUID } from "node:crypto";
import {
  BaseSheetRepository,
  type SheetRowObject,
} from "@/repositories/base.repository";
import {
  postCategoryJoinSchema,
  postTagJoinSchema,
} from "@/schemas/taxonomy.schema";

interface PostCategoryJoinRow {
  id: string;
  postId: string;
  categoryId: string;
  createdAt: string;
  version?: number;
}

interface PostTagJoinRow {
  id: string;
  postId: string;
  tagId: string;
  createdAt: string;
  version?: number;
}

class PostCategoriesRepository extends BaseSheetRepository<PostCategoryJoinRow> {
  constructor() {
    super("PostCategories", { usePublicCache: false });
  }

  protected fromRowMap(row: SheetRowObject): PostCategoryJoinRow {
    return postCategoryJoinSchema.parse({
      id: row.id,
      postId: row.postId,
      categoryId: row.categoryId,
      createdAt: row.createdAt,
    });
  }

  protected toRowMap(record: PostCategoryJoinRow): Record<string, string | number | boolean> {
    return {
      id: record.id,
      postId: record.postId,
      categoryId: record.categoryId,
      createdAt: record.createdAt,
    };
  }

  public async syncForPost(
    postId: string,
    categoryIds: string[],
    spreadsheetId?: string
  ): Promise<void> {
    const existing = (await this.listAll({ bypassCache: true, spreadsheetId })).filter(
      (r) => r.postId === postId
    );
    const desired = new Set(categoryIds);

    for (const row of existing) {
      if (!desired.has(row.categoryId)) {
        await this.deleteByKey(row.id, undefined, spreadsheetId);
      }
    }

    const existingSet = new Set(existing.map((r) => r.categoryId));
    const now = new Date().toISOString();
    for (const categoryId of desired) {
      if (!existingSet.has(categoryId)) {
        await this.insertRecord(
          {
            id: randomUUID(),
            postId,
            categoryId,
            createdAt: now,
          },
          spreadsheetId
        );
      }
    }
  }
}

class PostTagsRepository extends BaseSheetRepository<PostTagJoinRow> {
  constructor() {
    super("PostTags", { usePublicCache: false });
  }

  protected fromRowMap(row: SheetRowObject): PostTagJoinRow {
    return postTagJoinSchema.parse({
      id: row.id,
      postId: row.postId,
      tagId: row.tagId,
      createdAt: row.createdAt,
    });
  }

  protected toRowMap(record: PostTagJoinRow): Record<string, string | number | boolean> {
    return {
      id: record.id,
      postId: record.postId,
      tagId: record.tagId,
      createdAt: record.createdAt,
    };
  }

  public async syncForPost(
    postId: string,
    tagIds: string[],
    spreadsheetId?: string
  ): Promise<void> {
    const existing = (await this.listAll({ bypassCache: true, spreadsheetId })).filter(
      (r) => r.postId === postId
    );
    const desired = new Set(tagIds);

    for (const row of existing) {
      if (!desired.has(row.tagId)) {
        await this.deleteByKey(row.id, undefined, spreadsheetId);
      }
    }

    const existingSet = new Set(existing.map((r) => r.tagId));
    const now = new Date().toISOString();
    for (const tagId of desired) {
      if (!existingSet.has(tagId)) {
        await this.insertRecord(
          {
            id: randomUUID(),
            postId,
            tagId,
            createdAt: now,
          },
          spreadsheetId
        );
      }
    }
  }
}

export const postCategoriesRepository = new PostCategoriesRepository();
export const postTagsRepository = new PostTagsRepository();
