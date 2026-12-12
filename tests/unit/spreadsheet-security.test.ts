import { describe, expect, it } from "vitest";
import { escapeSpreadsheetFormula, sanitizeSheetRow } from "@/lib/security/spreadsheet";

describe("Spreadsheet formula injection protection", () => {
  it("prefixes dangerous formula starters with a single quote", () => {
    expect(escapeSpreadsheetFormula("=CMD()")).toBe("'=CMD()");
    expect(escapeSpreadsheetFormula("+1+1")).toBe("'+1+1");
    expect(escapeSpreadsheetFormula("-2+3")).toBe("'-2+3");
    expect(escapeSpreadsheetFormula("@SUM(A1:A2)")).toBe("'@SUM(A1:A2)");
    expect(escapeSpreadsheetFormula("  =HYPERLINK()")).toBe("'  =HYPERLINK()");
  });

  it("leaves normal text untouched", () => {
    expect(escapeSpreadsheetFormula("Hello WorkspacePress")).toBe("Hello WorkspacePress");
    expect(escapeSpreadsheetFormula("")).toBe("");
  });

  it("sanitizes mixed row values safely", () => {
    const row = sanitizeSheetRow(["=EVIL()", 42, true, null, undefined, "safe"]);
    expect(row).toEqual(["'=EVIL()", 42, true, "", "", "safe"]);
  });
});
