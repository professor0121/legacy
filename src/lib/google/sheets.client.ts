import "server-only";
import { google, type sheets_v4 } from "googleapis";
import { checkGoogleWorkspaceConfig, getServerEnv } from "@/config/env";
import { getGoogleAuthClient } from "@/lib/google/auth";
import { withGoogleRetry } from "@/lib/google/retry";
import { sanitizeSheetRow } from "@/lib/security/spreadsheet";
import type { GoogleServiceProbeResult } from "@/types/google-workspace";

export function getSheetsClient(): sheets_v4.Sheets {
  const auth = getGoogleAuthClient();
  return google.sheets({ version: "v4", auth });
}

function retryOptions(operationName: string) {
  const env = getServerEnv();
  return {
    operationName,
    maxRetries: env.GOOGLE_API_MAX_RETRIES,
    baseDelayMs: env.GOOGLE_API_RETRY_BASE_MS,
  };
}

export async function getSpreadsheetMetadata(spreadsheetId?: string) {
  const env = getServerEnv();
  const targetId = spreadsheetId ?? env.GOOGLE_SPREADSHEET_ID;
  if (!targetId) {
    throw new Error("GOOGLE_SPREADSHEET_ID is not configured.");
  }

  const sheets = getSheetsClient();
  const response = await withGoogleRetry(
    () =>
      sheets.spreadsheets.get({
        spreadsheetId: targetId,
        fields: "spreadsheetId,properties.title,sheets.properties(sheetId,title,gridProperties)",
      }),
    retryOptions("sheets.getMetadata")
  );
  return response.data;
}

export async function readSheetRange(range: string, spreadsheetId?: string): Promise<string[][]> {
  const env = getServerEnv();
  const targetId = spreadsheetId ?? env.GOOGLE_SPREADSHEET_ID;
  if (!targetId) {
    throw new Error("GOOGLE_SPREADSHEET_ID is not configured.");
  }

  const sheets = getSheetsClient();
  const response = await withGoogleRetry(
    () =>
      sheets.spreadsheets.values.get({
        spreadsheetId: targetId,
        range,
      }),
    retryOptions("sheets.readRange")
  );

  return (response.data.values ?? []).map((row) => row.map((cell) => String(cell ?? "")));
}

export async function batchReadSheetRanges(
  ranges: string[],
  spreadsheetId?: string
): Promise<Map<string, string[][]>> {
  const env = getServerEnv();
  const targetId = spreadsheetId ?? env.GOOGLE_SPREADSHEET_ID;
  if (!targetId) {
    throw new Error("GOOGLE_SPREADSHEET_ID is not configured.");
  }

  const sheets = getSheetsClient();
  const response = await withGoogleRetry(
    () =>
      sheets.spreadsheets.values.batchGet({
        spreadsheetId: targetId,
        ranges,
      }),
    retryOptions("sheets.batchReadRanges")
  );

  const result = new Map<string, string[][]>();
  for (const valueRange of response.data.valueRanges ?? []) {
    const key = valueRange.range ?? "";
    const rows = (valueRange.values ?? []).map((row) => row.map((cell) => String(cell ?? "")));
    result.set(key, rows);
  }
  return result;
}

export async function appendSheetRow(
  range: string,
  row: Array<string | number | boolean | null | undefined>,
  spreadsheetId?: string
): Promise<void> {
  const env = getServerEnv();
  const targetId = spreadsheetId ?? env.GOOGLE_SPREADSHEET_ID;
  if (!targetId) {
    throw new Error("GOOGLE_SPREADSHEET_ID is not configured.");
  }

  const sheets = getSheetsClient();
  const safeRow = sanitizeSheetRow(row);

  await withGoogleRetry(
    () =>
      sheets.spreadsheets.values.append({
        spreadsheetId: targetId,
        range,
        valueInputOption: "RAW",
        insertDataOption: "INSERT_ROWS",
        requestBody: {
          values: [safeRow],
        },
      }),
    retryOptions("sheets.appendRow")
  );
}

export async function updateSheetRange(
  range: string,
  rows: Array<Array<string | number | boolean | null | undefined>>,
  spreadsheetId?: string
): Promise<void> {
  const env = getServerEnv();
  const targetId = spreadsheetId ?? env.GOOGLE_SPREADSHEET_ID;
  if (!targetId) {
    throw new Error("GOOGLE_SPREADSHEET_ID is not configured.");
  }

  const sheets = getSheetsClient();
  const safeRows = rows.map(sanitizeSheetRow);

  await withGoogleRetry(
    () =>
      sheets.spreadsheets.values.update({
        spreadsheetId: targetId,
        range,
        valueInputOption: "RAW",
        requestBody: {
          values: safeRows,
        },
      }),
    retryOptions("sheets.updateRange")
  );
}

export async function clearSheetRange(range: string, spreadsheetId?: string): Promise<void> {
  const env = getServerEnv();
  const targetId = spreadsheetId ?? env.GOOGLE_SPREADSHEET_ID;
  if (!targetId) {
    throw new Error("GOOGLE_SPREADSHEET_ID is not configured.");
  }

  const sheets = getSheetsClient();
  await withGoogleRetry(
    () =>
      sheets.spreadsheets.values.clear({
        spreadsheetId: targetId,
        range,
      }),
    retryOptions("sheets.clearRange")
  );
}

export async function batchUpdateSpreadsheet(
  requests: sheets_v4.Schema$Request[],
  spreadsheetId?: string
): Promise<sheets_v4.Schema$BatchUpdateSpreadsheetResponse> {
  const env = getServerEnv();
  const targetId = spreadsheetId ?? env.GOOGLE_SPREADSHEET_ID;
  if (!targetId) {
    throw new Error("GOOGLE_SPREADSHEET_ID is not configured.");
  }

  const sheets = getSheetsClient();
  const response = await withGoogleRetry(
    () =>
      sheets.spreadsheets.batchUpdate({
        spreadsheetId: targetId,
        requestBody: {
          requests,
        },
      }),
    retryOptions("sheets.batchUpdateSpreadsheet")
  );
  return response.data;
}

export async function createSpreadsheet(title: string): Promise<string> {
  const sheets = getSheetsClient();
  const response = await withGoogleRetry(
    () =>
      sheets.spreadsheets.create({
        requestBody: {
          properties: { title },
        },
        fields: "spreadsheetId",
      }),
    retryOptions("sheets.createSpreadsheet")
  );

  if (!response.data.spreadsheetId) {
    throw new Error("Google Sheets API did not return a spreadsheetId.");
  }
  return response.data.spreadsheetId;
}

export async function probeSheetsConnection(): Promise<GoogleServiceProbeResult> {
  const start = Date.now();
  const config = checkGoogleWorkspaceConfig();
  const env = getServerEnv();

  if (
    !env.GOOGLE_SPREADSHEET_ID ||
    config.missingKeys.some((k) => k !== "GOOGLE_DRIVE_ROOT_FOLDER_ID")
  ) {
    return {
      service: "sheets",
      status: "unconfigured",
      latencyMs: Date.now() - start,
      message: "Google Sheets credentials or GOOGLE_SPREADSHEET_ID not configured.",
    };
  }

  try {
    const metadata = await getSpreadsheetMetadata(env.GOOGLE_SPREADSHEET_ID);
    const sheetTitles = (metadata.sheets ?? [])
      .map((s) => s.properties?.title)
      .filter((t): t is string => Boolean(t));

    return {
      service: "sheets",
      status: "healthy",
      latencyMs: Date.now() - start,
      message: `Connected to spreadsheet "${metadata.properties?.title ?? "Untitled"}".`,
      details: {
        spreadsheetTitle: metadata.properties?.title ?? "Untitled",
        tabCount: sheetTitles.length,
        tabs: sheetTitles,
      },
    };
  } catch (error) {
    return {
      service: "sheets",
      status: "error",
      latencyMs: Date.now() - start,
      message: error instanceof Error ? error.message : "Failed to connect to Google Sheets API.",
    };
  }
}
