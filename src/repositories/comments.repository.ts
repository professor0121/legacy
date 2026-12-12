import "server-only";
import { randomUUID } from "node:crypto";
import { BaseSheetRepository, type SheetRowObject } from "@/repositories/base.repository";
import { parseSheetInt } from "@/schemas/google-record.schema";
import { commentRecordSchema, type CommentRecord } from "@/schemas/operations.schema";

export class CommentsRepository extends BaseSheetRepository<CommentRecord> {
  constructor() {
    super("Comments", { usePublicCache: false });
  }

  protected fromRowMap(row: SheetRowObject): CommentRecord {
    return commentRecordSchema.parse({
      id: row.id,
      postId: row.postId,
      parentCommentId: row.parentCommentId ?? "",
      authorUserId: row.authorUserId ?? "",
      guestName: row.guestName ?? "",
      guestEmail: row.guestEmail ?? "",
      body: row.body,
      status: row.status || "pending",
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      version: parseSheetInt(row.version, 1),
    });
  }

  protected toRowMap(record: CommentRecord): Record<string, string | number | boolean> {
    return {
      id: record.id,
      postId: record.postId,
      parentCommentId: record.parentCommentId,
      authorUserId: record.authorUserId,
      guestName: record.guestName,
      guestEmail: record.guestEmail,
      body: record.body,
      status: record.status,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      version: record.version,
    };
  }

  public async listApprovedForPost(postId: string): Promise<CommentRecord[]> {
    const all = await this.listAll({ bypassCache: true });
    return all
      .filter((c) => c.postId === postId && c.status === "approved")
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  public async create(input: {
    postId: string;
    parentCommentId?: string;
    authorUserId?: string;
    guestName?: string;
    guestEmail?: string;
    body: string;
    status?: "pending" | "approved" | "spam" | "rejected";
  }): Promise<CommentRecord> {
    const now = new Date().toISOString();
    const record = commentRecordSchema.parse({
      id: randomUUID(),
      postId: input.postId,
      parentCommentId: input.parentCommentId ?? "",
      authorUserId: input.authorUserId ?? "",
      guestName: input.guestName ?? "",
      guestEmail: input.guestEmail ?? "",
      body: input.body,
      status: input.status ?? "pending",
      createdAt: now,
      updatedAt: now,
      version: 1,
    });
    return this.insertRecord(record);
  }

  public async updateStatus(
    id: string,
    status: "pending" | "approved" | "spam" | "rejected",
    expectedVersion: number
  ): Promise<CommentRecord> {
    return this.updateRecordWithOptimisticLock(id, expectedVersion, (curr) =>
      commentRecordSchema.parse({
        ...curr,
        status,
        updatedAt: new Date().toISOString(),
        version: curr.version + 1,
      })
    );
  }
}

export const commentsRepository = new CommentsRepository();
