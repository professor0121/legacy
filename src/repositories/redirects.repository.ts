import "server-only";
import { randomUUID } from "node:crypto";
import {
  BaseSheetRepository,
  type SheetRowObject,
} from "@/repositories/base.repository";
import { parseSheetBoolean, parseSheetInt } from "@/schemas/google-record.schema";
import { redirectRecordSchema, type RedirectRecord } from "@/schemas/operations.schema";

export function normalizeRedirectPath(rawPath: string): string {
  const trimmed = rawPath.trim();
  if (!trimmed) return "/";
  const withSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return withSlash.length > 1 ? withSlash.replace(/\/+$/, "") : withSlash;
}

export class RedirectsRepository extends BaseSheetRepository<RedirectRecord> {
  constructor() {
    super("Redirects", { usePublicCache: true });
  }

  protected fromRowMap(row: SheetRowObject): RedirectRecord {
    const code = parseSheetInt(row.statusCode, 301);
    const validCode =
      code === 301 || code === 302 || code === 307 || code === 308 || code === 410 ? code : 301;

    return redirectRecordSchema.parse({
      id: row.id,
      sourcePath: normalizeRedirectPath(row.sourcePath ?? ""),
      destinationUrl: row.destinationUrl ?? "",
      statusCode: validCode,
      isActive: parseSheetBoolean(row.isActive, true),
      updatedAt: row.updatedAt || new Date().toISOString(),
      version: parseSheetInt(row.version, 1),
    });
  }

  protected toRowMap(record: RedirectRecord): Record<string, string | number | boolean> {
    return {
      id: record.id,
      sourcePath: record.sourcePath,
      destinationUrl: record.destinationUrl,
      statusCode: record.statusCode,
      isActive: record.isActive,
      updatedAt: record.updatedAt,
      version: record.version,
    };
  }

  public async findActiveByPath(path: string): Promise<RedirectRecord | null> {
    const normalized = normalizeRedirectPath(path);
    const all = await this.listAll();
    return all.find((r) => r.isActive && r.sourcePath === normalized) ?? null;
  }

  public async create(input: {
    sourcePath: string;
    destinationUrl: string;
    statusCode: 301 | 302 | 307 | 308 | 410;
    isActive?: boolean;
  }): Promise<RedirectRecord> {
    const normalizedSource = normalizeRedirectPath(input.sourcePath);
    const existing = await this.listAll({ bypassCache: true });
    if (existing.some((r) => r.sourcePath === normalizedSource)) {
      throw new Error(`A redirect rule for "${normalizedSource}" already exists.`);
    }

    if (input.statusCode !== 410 && !input.destinationUrl.trim()) {
      throw new Error("Destination URL is required for redirect status codes.");
    }
    if (
      input.destinationUrl.trim().startsWith("/") &&
      normalizeRedirectPath(input.destinationUrl) === normalizedSource
    ) {
      throw new Error("Redirect destination cannot equal source path.");
    }

    const record = redirectRecordSchema.parse({
      id: randomUUID(),
      sourcePath: normalizedSource,
      destinationUrl: input.statusCode === 410 ? "" : input.destinationUrl.trim(),
      statusCode: input.statusCode,
      isActive: input.isActive ?? true,
      updatedAt: new Date().toISOString(),
      version: 1,
    });
    return this.insertRecord(record);
  }

  public async update(
    id: string,
    input: {
      sourcePath?: string;
      destinationUrl?: string;
      statusCode?: 301 | 302 | 307 | 308 | 410;
      isActive?: boolean;
      expectedVersion: number;
    }
  ): Promise<RedirectRecord> {
    return this.updateRecordWithOptimisticLock(id, input.expectedVersion, (curr) =>
      redirectRecordSchema.parse({
        ...curr,
        sourcePath: input.sourcePath ? normalizeRedirectPath(input.sourcePath) : curr.sourcePath,
        destinationUrl:
          input.destinationUrl !== undefined ? input.destinationUrl.trim() : curr.destinationUrl,
        statusCode: input.statusCode ?? curr.statusCode,
        isActive: input.isActive ?? curr.isActive,
        updatedAt: new Date().toISOString(),
        version: curr.version + 1,
      })
    );
  }
}

export const redirectsRepository = new RedirectsRepository();
