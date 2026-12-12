const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * Escapes untrusted user-supplied strings before writing them to Google Sheets
 * to prevent spreadsheet formula injection (CWE-1236).
 */
export function escapeSpreadsheetFormula(value: string): string {
  if (!value) return value;
  const trimmedLeading = value.replace(/^ +/, "");
  if (FORMULA_PREFIX_RE.test(value) || FORMULA_PREFIX_RE.test(trimmedLeading)) {
    return `'${value}`;
  }
  return value;
}

/**
 * Sanitizes a row of cell values before appending or updating in Google Sheets.
 * Only string values are formula-escaped; numbers and booleans pass through safely.
 */
export function sanitizeSheetRow(
  values: Array<string | number | boolean | null | undefined>
): Array<string | number | boolean> {
  return values.map((cell) => {
    if (cell === null || cell === undefined) {
      return "";
    }
    if (typeof cell === "string") {
      return escapeSpreadsheetFormula(cell);
    }
    return cell;
  });
}
