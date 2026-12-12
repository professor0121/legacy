import "server-only";
import { randomUUID } from "node:crypto";
import { BaseSheetRepository, type SheetRowObject } from "@/repositories/base.repository";
import { parseSheetBoolean } from "@/schemas/google-record.schema";
import { notificationRecordSchema, type NotificationRecord } from "@/schemas/operations.schema";

export class NotificationsRepository extends BaseSheetRepository<
  NotificationRecord & { version?: number }
> {
  constructor() {
    super("Notifications", { usePublicCache: false });
  }

  protected fromRowMap(row: SheetRowObject): NotificationRecord {
    return notificationRecordSchema.parse({
      id: row.id,
      recipientUserId: row.recipientUserId,
      type: row.type,
      title: row.title,
      message: row.message ?? "",
      targetUrl: row.targetUrl ?? "",
      isRead: parseSheetBoolean(row.isRead, false),
      createdAt: row.createdAt,
    });
  }

  protected toRowMap(record: NotificationRecord): Record<string, string | number | boolean> {
    return {
      id: record.id,
      recipientUserId: record.recipientUserId,
      type: record.type,
      title: record.title,
      message: record.message,
      targetUrl: record.targetUrl,
      isRead: record.isRead,
      createdAt: record.createdAt,
    };
  }

  public async listForUser(recipientUserId: string): Promise<NotificationRecord[]> {
    const all = await this.listAll({ bypassCache: true });
    return all
      .filter((n) => n.recipientUserId === recipientUserId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  public async create(input: {
    recipientUserId: string;
    type: string;
    title: string;
    message?: string;
    targetUrl?: string;
  }): Promise<NotificationRecord> {
    const record = notificationRecordSchema.parse({
      id: randomUUID(),
      recipientUserId: input.recipientUserId,
      type: input.type,
      title: input.title,
      message: input.message ?? "",
      targetUrl: input.targetUrl ?? "",
      isRead: false,
      createdAt: new Date().toISOString(),
    });
    return this.insertRecord(record);
  }

  public async setReadStatus(id: string, isRead: boolean): Promise<NotificationRecord> {
    return this.updateRecordWithOptimisticLock(id, undefined, (curr) => ({
      ...curr,
      isRead,
    }));
  }
}

export const notificationsRepository = new NotificationsRepository();
