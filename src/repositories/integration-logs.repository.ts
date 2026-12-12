import "server-only";
import { randomUUID } from "node:crypto";
import { BaseSheetRepository, type SheetRowObject } from "@/repositories/base.repository";
import { integrationLogRecordSchema, type IntegrationLogRecord } from "@/schemas/operations.schema";

export class IntegrationLogsRepository extends BaseSheetRepository<
  IntegrationLogRecord & { version?: number }
> {
  constructor() {
    super("IntegrationLogs", { usePublicCache: false });
  }

  protected fromRowMap(row: SheetRowObject): IntegrationLogRecord {
    return integrationLogRecordSchema.parse({
      id: row.id,
      integrationName: row.integrationName,
      action: row.action,
      status: row.status || "success",
      message: row.message ?? "",
      createdAt: row.createdAt,
    });
  }

  protected toRowMap(record: IntegrationLogRecord): Record<string, string | number | boolean> {
    return {
      id: record.id,
      integrationName: record.integrationName,
      action: record.action,
      status: record.status,
      message: record.message,
      createdAt: record.createdAt,
    };
  }

  public async record(input: {
    integrationName: string;
    action: string;
    status: "success" | "warning" | "error";
    message: string;
  }): Promise<IntegrationLogRecord> {
    const entry = integrationLogRecordSchema.parse({
      id: randomUUID(),
      integrationName: input.integrationName,
      action: input.action,
      status: input.status,
      message: input.message,
      createdAt: new Date().toISOString(),
    });
    return this.insertRecord(entry);
  }
}

export const integrationLogsRepository = new IntegrationLogsRepository();
