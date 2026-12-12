import "server-only";
import { getServerEnv } from "@/config/env";
import { workspacePublicCache } from "@/lib/cache/memory-cache";
import { ConcurrencyConflictError, withWriteLock } from "@/lib/google/concurrency";
import { WORKBOOK_SCHEMA } from "@/lib/google/schema";
import {
  appendSheetRow,
  batchUpdateSpreadsheet,
  getSpreadsheetMetadata,
  readSheetRange,
  updateSheetRange,
} from "@/lib/google/sheets.client";
import type { RequiredSheetTab } from "@/lib/google/workspace.config";

export interface RepositoryQueryOptions {
  spreadsheetId?: string;
  bypassCache?: boolean;
}

export interface SheetRowObject {
  [column: string]: string;
}

function columnIndexToLetter(index: number): string {
  let num = index + 1;
  let result = "";
  while (num > 0) {
    const rem = (num - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    num = Math.floor((num - 1) / 26);
  }
  return result;
}

export class RecordNotFoundError extends Error {
  constructor(entityType: string, id: string) {
    super(`${entityType} record not found: ${id}`);
    this.name = "RecordNotFoundError";
  }
}

export class DuplicateSlugError extends Error {
  constructor(entityType: string, slug: string) {
    super(`Duplicate slug "${slug}" already exists in ${entityType}.`);
    this.name = "DuplicateSlugError";
  }
}

export abstract class BaseSheetRepository<TRecord extends { version?: number }> {
  protected readonly tab: RequiredSheetTab;
  protected readonly usePublicCache: boolean;
  protected readonly primaryKey: string;

  constructor(tab: RequiredSheetTab, options: { usePublicCache?: boolean } = {}) {
    this.tab = tab;
    this.usePublicCache = options.usePublicCache ?? false;
    this.primaryKey = WORKBOOK_SCHEMA[tab].primaryKey;
  }

  protected abstract fromRowMap(rowMap: SheetRowObject): TRecord;
  protected abstract toRowMap(record: TRecord): Record<string, string | number | boolean>;

  protected cacheKey(spreadsheetId?: string): string {
    const id = spreadsheetId ?? getServerEnv().GOOGLE_SPREADSHEET_ID ?? "default";
    return `sheet:${id}:${this.tab}:all`;
  }

  public invalidateCache(spreadsheetId?: string): void {
    const id = spreadsheetId ?? getServerEnv().GOOGLE_SPREADSHEET_ID ?? "default";
    workspacePublicCache.invalidatePrefix(`sheet:${id}:${this.tab}:`);
  }

  private async readTableWithHeaders(spreadsheetId?: string): Promise<{
    headers: string[];
    rows: Array<{ rowNumber: number; map: SheetRowObject }>;
  }> {
    const raw = await readSheetRange(`'${this.tab}'!A1:ZZ`, spreadsheetId);
    const headerRow = raw[0] ?? [...WORKBOOK_SCHEMA[this.tab].columns];
    const headers = headerRow.map((h) => h.trim());

    const rows: Array<{ rowNumber: number; map: SheetRowObject }> = [];
    for (let i = 1; i < raw.length; i++) {
      const cells = raw[i] ?? [];
      if (cells.every((cell) => cell.trim() === "")) {
        continue;
      }
      const map: SheetRowObject = {};
      for (let col = 0; col < headers.length; col++) {
        const header = headers[col];
        if (header) {
          map[header] = cells[col] ?? "";
        }
      }
      rows.push({ rowNumber: i + 1, map });
    }

    return { headers, rows };
  }

  public async listAll(options: RepositoryQueryOptions = {}): Promise<TRecord[]> {
    const key = this.cacheKey(options.spreadsheetId);
    if (this.usePublicCache && !options.bypassCache) {
      const cached = workspacePublicCache.get<TRecord[]>(key);
      if (cached) return cached;
    }

    const { rows } = await this.readTableWithHeaders(options.spreadsheetId);
    const records = rows.map((entry) => this.fromRowMap(entry.map));

    if (this.usePublicCache && !options.bypassCache) {
      const ttl = getServerEnv().PUBLIC_CACHE_TTL_SECONDS;
      workspacePublicCache.set(key, records, ttl);
    }

    return records;
  }

  public async findByKey(
    keyValue: string,
    options: RepositoryQueryOptions = {}
  ): Promise<TRecord | null> {
    const all = await this.listAll(options);
    return (
      all.find((item) => {
        const record = item as unknown as Record<string, unknown>;
        return String(record[this.primaryKey] ?? "") === keyValue;
      }) ?? null
    );
  }

  protected async insertRecord(
    record: TRecord,
    spreadsheetId?: string
  ): Promise<TRecord> {
    const lockKey = `${spreadsheetId ?? "default"}:${this.tab}`;
    return withWriteLock(lockKey, async () => {
      const { headers } = await this.readTableWithHeaders(spreadsheetId);
      const effectiveHeaders =
        headers.length > 0 ? headers : [...WORKBOOK_SCHEMA[this.tab].columns];
      const map = this.toRowMap(record);
      const rowValues = effectiveHeaders.map((col) => map[col] ?? "");

      await appendSheetRow(`'${this.tab}'!A1`, rowValues, spreadsheetId);
      this.invalidateCache(spreadsheetId);
      return record;
    });
  }

  protected async updateRecordWithOptimisticLock(
    keyValue: string,
    expectedVersion: number | undefined,
    updater: (current: TRecord) => TRecord,
    spreadsheetId?: string
  ): Promise<TRecord> {
    const lockKey = `${spreadsheetId ?? "default"}:${this.tab}`;
    return withWriteLock(lockKey, async () => {
      const { headers, rows } = await this.readTableWithHeaders(spreadsheetId);
      const target = rows.find((r) => (r.map[this.primaryKey] ?? "") === keyValue);
      if (!target) {
        throw new RecordNotFoundError(this.tab, keyValue);
      }

      const current = this.fromRowMap(target.map);
      if (
        expectedVersion !== undefined &&
        current.version !== undefined &&
        current.version !== expectedVersion
      ) {
        throw new ConcurrencyConflictError(
          this.tab,
          keyValue,
          expectedVersion,
          current.version
        );
      }

      const next = updater(current);
      const map = this.toRowMap(next);
      const rowValues = headers.map((col) => map[col] ?? "");
      const endCol = columnIndexToLetter(headers.length - 1);

      await updateSheetRange(
        `'${this.tab}'!A${target.rowNumber}:${endCol}${target.rowNumber}`,
        [rowValues],
        spreadsheetId
      );
      this.invalidateCache(spreadsheetId);
      return next;
    });
  }

  public async deleteByKey(
    keyValue: string,
    expectedVersion?: number,
    spreadsheetId?: string
  ): Promise<void> {
    const lockKey = `${spreadsheetId ?? "default"}:${this.tab}`;
    return withWriteLock(lockKey, async () => {
      const { rows } = await this.readTableWithHeaders(spreadsheetId);
      const target = rows.find((r) => (r.map[this.primaryKey] ?? "") === keyValue);
      if (!target) {
        throw new RecordNotFoundError(this.tab, keyValue);
      }

      const current = this.fromRowMap(target.map);
      if (
        expectedVersion !== undefined &&
        current.version !== undefined &&
        current.version !== expectedVersion
      ) {
        throw new ConcurrencyConflictError(
          this.tab,
          keyValue,
          expectedVersion,
          current.version
        );
      }

      const metadata = await getSpreadsheetMetadata(spreadsheetId);
      const sheetId = (metadata.sheets ?? []).find(
        (s) => s.properties?.title === this.tab
      )?.properties?.sheetId;

      if (typeof sheetId !== "number") {
        throw new Error(`Sheet tab "${this.tab}" not found in spreadsheet.`);
      }

      await batchUpdateSpreadsheet(
        [
          {
            deleteDimension: {
              range: {
                sheetId,
                dimension: "ROWS",
                startIndex: target.rowNumber - 1,
                endIndex: target.rowNumber,
              },
            },
          },
        ],
        spreadsheetId
      );

      this.invalidateCache(spreadsheetId);
    });
  }
}
