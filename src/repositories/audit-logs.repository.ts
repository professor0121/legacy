import "server-only";
import { randomUUID } from "node:crypto";
import {
  BaseSheetRepository,
  type SheetRowObject,
} from "@/repositories/base.repository";
import { auditLogRecordSchema, type AuditLogRecord } from "@/schemas/operations.schema";

export class AuditLogsRepository extends BaseSheetRepository<AuditLogRecord & { version?: number }> {
  constructor() {
    super("AuditLogs", { usePublicCache: false });
  }

  protected fromRowMap(row: SheetRowObject): AuditLogRecord {
    return auditLogRecordSchema.parse({
      id: row.id,
      actorUserId: row.actorUserId,
      action: row.action,
      entityType: row.entityType,
      entityId: row.entityId ?? "",
      summary: row.summary ?? "",
      createdAt: row.createdAt,
      requestId: row.requestId ?? "",
    });
  }

  protected toRowMap(record: AuditLogRecord): Record<string, string | number | boolean> {
    return {
      id: record.id,
      actorUserId: record.actorUserId,
      action: record.action,
      entityType: record.entityType,
      entityId: record.entityId,
      summary: record.summary,
      createdAt: record.createdAt,
      requestId: record.requestId,
    };
  }

  public async recordEvent(
    input: Omit<AuditLogRecord, "id" | "createdAt">,
    spreadsheetId?: string
  ): Promise<AuditLogRecord> {
    const entry = auditLogRecordSchema.parse({
      ...input,
      id: randomUUID(),
      createdAt: new Date().toISOString(),
    });
    return this.insertRecord(entry, spreadsheetId);
  }
}

export const auditLogsRepository = new AuditLogsRepository();
