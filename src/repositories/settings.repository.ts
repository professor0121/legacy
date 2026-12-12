import "server-only";
import {
  BaseSheetRepository,
  type RepositoryQueryOptions,
  type SheetRowObject,
} from "@/repositories/base.repository";
import type { RequiredSheetTab } from "@/lib/google/workspace.config";
import { settingRecordSchema, type SettingRecord } from "@/schemas/operations.schema";

export type SettingsTab =
  | "SiteSettings"
  | "SEOSettings"
  | "ThemeSettings"
  | "EmailSettings"
  | "IntegrationSettings"
  | "NavigationSettings";

const PUBLIC_SETTINGS_TABS = new Set<SettingsTab>([
  "SiteSettings",
  "SEOSettings",
  "ThemeSettings",
  "NavigationSettings",
]);

export class SettingsRepository extends BaseSheetRepository<SettingRecord & { version?: number }> {
  constructor(tab: SettingsTab) {
    super(tab as RequiredSheetTab, { usePublicCache: PUBLIC_SETTINGS_TABS.has(tab) });
  }

  protected fromRowMap(row: SheetRowObject): SettingRecord {
    return settingRecordSchema.parse({
      key: row.key,
      valueJson: row.valueJson || "{}",
      updatedAt: row.updatedAt || new Date().toISOString(),
      updatedBy: row.updatedBy || "system",
    });
  }

  protected toRowMap(record: SettingRecord): Record<string, string | number | boolean> {
    return {
      key: record.key,
      valueJson: record.valueJson,
      updatedAt: record.updatedAt,
      updatedBy: record.updatedBy,
    };
  }

  public async getJson<T>(
    key: string,
    options: RepositoryQueryOptions = {}
  ): Promise<T | null> {
    const record = await this.findByKey(key, options);
    if (!record) return null;
    return JSON.parse(record.valueJson) as T;
  }

  public async setJson<T>(
    key: string,
    value: T,
    updatedBy = "system",
    spreadsheetId?: string
  ): Promise<SettingRecord> {
    const existing = await this.findByKey(key, { bypassCache: true, spreadsheetId });
    const now = new Date().toISOString();
    const payload = JSON.stringify(value);

    if (!existing) {
      return this.insertRecord(
        {
          key,
          valueJson: payload,
          updatedAt: now,
          updatedBy,
        },
        spreadsheetId
      );
    }

    return this.updateRecordWithOptimisticLock(
      key,
      undefined,
      () => ({
        key,
        valueJson: payload,
        updatedAt: now,
        updatedBy,
      }),
      spreadsheetId
    );
  }
}

export const siteSettingsRepository = new SettingsRepository("SiteSettings");
export const seoSettingsRepository = new SettingsRepository("SEOSettings");
export const themeSettingsRepository = new SettingsRepository("ThemeSettings");
export const emailSettingsRepository = new SettingsRepository("EmailSettings");
export const integrationSettingsRepository = new SettingsRepository("IntegrationSettings");
export const navigationSettingsRepository = new SettingsRepository("NavigationSettings");
