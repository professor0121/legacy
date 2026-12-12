import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

function loadEnvFile(filename: string): void {
  const fullPath = resolve(process.cwd(), filename);
  if (!existsSync(fullPath)) return;

  const lines = readFileSync(fullPath, "utf8").split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

function updateEnvLocalValues(updates: Record<string, string>): void {
  const envPath = resolve(process.cwd(), ".env.local");
  if (!existsSync(envPath)) return;

  let content = readFileSync(envPath, "utf8");
  for (const [key, value] of Object.entries(updates)) {
    const lineRegex = new RegExp(`^${key}=.*$`, "m");
    if (lineRegex.test(content)) {
      content = content.replace(lineRegex, `${key}=${value}`);
    } else {
      content += `\n${key}=${value}\n`;
    }
  }
  writeFileSync(envPath, content, "utf8");
}

async function main(): Promise<void> {
  loadEnvFile(".env.local");
  loadEnvFile(".env");

  const writeEnv = process.argv.includes("--write-env");
  const { provisionGoogleWorkspace } = await import("../src/lib/google/provisioning");
  const { getAllowedAdminEmails } = await import("../src/config/env");

  const allowedEmails = getAllowedAdminEmails();
  const result = await provisionGoogleWorkspace({
    adminEmail: allowedEmails[0],
  });

  if (writeEnv) {
    updateEnvLocalValues({
      GOOGLE_SPREADSHEET_ID: result.spreadsheetId,
      GOOGLE_DRIVE_ROOT_FOLDER_ID: result.rootFolderId,
    });
  }

  console.log(
    JSON.stringify(
      {
        status: "provisioned",
        rootFolderId: result.rootFolderId,
        spreadsheetId: result.spreadsheetId,
        createdRootFolder: result.createdRootFolder,
        createdSpreadsheet: result.createdSpreadsheet,
        folders: result.folders,
        migration: result.migration,
        seededRoles: result.seededRoles,
        seededSettings: result.seededSettings,
        updatedEnvLocal: writeEnv,
      },
      null,
      2
    )
  );
}

void main();
