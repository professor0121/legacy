import "server-only";
import type { sheets_v4 } from "googleapis";
import {
  getSchemaVersion,
  getWorkbookSchemaChecksum,
  validateTabHeaders,
  WORKBOOK_SCHEMA,
  type TabValidationIssue,
  type WorkbookValidationResult,
} from "@/lib/google/schema";
import {
  appendSheetRow,
  batchReadSheetRanges,
  batchUpdateSpreadsheet,
  getSpreadsheetMetadata,
  readSheetRange,
  updateSheetRange,
} from "@/lib/google/sheets.client";
import { REQUIRED_SHEET_TABS, type RequiredSheetTab } from "@/lib/google/workspace.config";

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

export async function validateWorkbookSchema(
  spreadsheetId?: string
): Promise<WorkbookValidationResult> {
  const metadata = await getSpreadsheetMetadata(spreadsheetId);
  const existingTitles = new Set(
    (metadata.sheets ?? [])
      .map((sheet) => sheet.properties?.title)
      .filter((title): title is string => Boolean(title))
  );

  const missingTabs: RequiredSheetTab[] = REQUIRED_SHEET_TABS.filter(
    (tab) => !existingTitles.has(tab)
  );
  const presentTabs: RequiredSheetTab[] = REQUIRED_SHEET_TABS.filter((tab) =>
    existingTitles.has(tab)
  );

  const tabIssues: TabValidationIssue[] = missingTabs.map((tab) => ({
    tab,
    issueType: "missing_tab",
    details: [...WORKBOOK_SCHEMA[tab].columns],
  }));

  if (presentTabs.length > 0) {
    const headerRanges = presentTabs.map((tab) => `'${tab}'!1:1`);
    const headerMap = await batchReadSheetRanges(headerRanges, spreadsheetId);

    for (const tab of presentTabs) {
      // Match returned range key (Google Sheets may normalize quotes around single-word tab names)
      let headers: string[] = [];
      for (const [rangeKey, rows] of headerMap.entries()) {
        if (rangeKey.startsWith(`'${tab}'!`) || rangeKey.startsWith(`${tab}!`)) {
          headers = rows[0] ?? [];
          break;
        }
      }
      const issues = validateTabHeaders(tab, headers);
      tabIssues.push(...issues);
    }
  }

  return {
    valid: missingTabs.length === 0 && tabIssues.every((i) => i.issueType === "unexpected_columns"),
    schemaVersion: getSchemaVersion(),
    missingTabs,
    tabIssues,
    checkedTabs: REQUIRED_SHEET_TABS.length,
  };
}

export interface MigrationReport {
  schemaVersion: string;
  checksum: string;
  createdTabs: RequiredSheetTab[];
  updatedHeaders: Array<{ tab: RequiredSheetTab; addedColumns: string[] }>;
  recordedMigration: boolean;
}

/**
 * Idempotently creates missing tabs, ensures all expected header columns exist,
 * applies frozen header formatting, and records the schema version in SchemaMigrations.
 * Existing data rows are preserved without overwriting.
 */
export async function runSchemaMigrations(
  spreadsheetId?: string,
  notes = "Idempotent schema synchronization"
): Promise<MigrationReport> {
  const metadata = await getSpreadsheetMetadata(spreadsheetId);
  const existingSheets = new Map<string, number>();

  for (const sheet of metadata.sheets ?? []) {
    const title = sheet.properties?.title;
    const sheetId = sheet.properties?.sheetId;
    if (title && typeof sheetId === "number") {
      existingSheets.set(title, sheetId);
    }
  }

  const createdTabs: RequiredSheetTab[] = [];
  const addRequests: sheets_v4.Schema$Request[] = [];

  for (const tab of REQUIRED_SHEET_TABS) {
    if (!existingSheets.has(tab)) {
      createdTabs.push(tab);
      addRequests.push({
        addSheet: {
          properties: {
            title: tab,
            gridProperties: {
              frozenRowCount: 1,
            },
          },
        },
      });
    }
  }

  if (addRequests.length > 0) {
    const response = await batchUpdateSpreadsheet(addRequests, spreadsheetId);
    for (const reply of response.replies ?? []) {
      const title = reply.addSheet?.properties?.title;
      const sheetId = reply.addSheet?.properties?.sheetId;
      if (title && typeof sheetId === "number") {
        existingSheets.set(title, sheetId);
      }
    }
  }

  const headerRanges = REQUIRED_SHEET_TABS.map((tab) => `'${tab}'!1:1`);
  const headerMap = await batchReadSheetRanges(headerRanges, spreadsheetId);
  const updatedHeaders: Array<{ tab: RequiredSheetTab; addedColumns: string[] }> = [];
  const formatRequests: sheets_v4.Schema$Request[] = [];

  for (const tab of REQUIRED_SHEET_TABS) {
    let actualHeaders: string[] = [];
    for (const [rangeKey, rows] of headerMap.entries()) {
      if (rangeKey.startsWith(`'${tab}'!`) || rangeKey.startsWith(`${tab}!`)) {
        actualHeaders = rows[0] ?? [];
        break;
      }
    }

    const expectedColumns = [...WORKBOOK_SCHEMA[tab].columns];
    const cleanActual = actualHeaders.map((h) => h.trim()).filter(Boolean);

    if (cleanActual.length === 0) {
      const endCol = columnIndexToLetter(expectedColumns.length - 1);
      await updateSheetRange(`'${tab}'!A1:${endCol}1`, [expectedColumns], spreadsheetId);
      updatedHeaders.push({ tab, addedColumns: expectedColumns });
    } else {
      const actualSet = new Set(cleanActual);
      const missingColumns = expectedColumns.filter((col) => !actualSet.has(col));
      if (missingColumns.length > 0) {
        const mergedHeaders = [...cleanActual, ...missingColumns];
        const endCol = columnIndexToLetter(mergedHeaders.length - 1);
        await updateSheetRange(`'${tab}'!A1:${endCol}1`, [mergedHeaders], spreadsheetId);
        updatedHeaders.push({ tab, addedColumns: missingColumns });
      }
    }

    const sheetId = existingSheets.get(tab);
    if (typeof sheetId === "number" && createdTabs.includes(tab)) {
      formatRequests.push({
        repeatCell: {
          range: {
            sheetId,
            startRowIndex: 0,
            endRowIndex: 1,
          },
          cell: {
            userEnteredFormat: {
              textFormat: { bold: true },
              backgroundColor: { red: 0.94, green: 0.95, blue: 0.97 },
            },
          },
          fields: "userEnteredFormat(textFormat,backgroundColor)",
        },
      });
    }
  }

  if (formatRequests.length > 0) {
    await batchUpdateSpreadsheet(formatRequests, spreadsheetId);
  }

  const version = getSchemaVersion();
  const checksum = getWorkbookSchemaChecksum();
  const migrationRows = await readSheetRange("'SchemaMigrations'!A2:E", spreadsheetId);
  const alreadyRecorded = migrationRows.some(
    (row) => row[0] === version && row[2] === checksum
  );

  let recordedMigration = false;
  if (!alreadyRecorded) {
    await appendSheetRow(
      "'SchemaMigrations'!A:E",
      [version, `schema-v${version}`, checksum, new Date().toISOString(), notes],
      spreadsheetId
    );
    recordedMigration = true;
  }

  return {
    schemaVersion: version,
    checksum,
    createdTabs,
    updatedHeaders,
    recordedMigration,
  };
}
