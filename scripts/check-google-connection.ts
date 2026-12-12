import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Lightweight .env.local loader for standalone CLI scripts (tsx).
 * Does not override variables already set in process.env.
 */
function loadLocalEnvFile(filename: string): void {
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

async function main(): Promise<void> {
  loadLocalEnvFile(".env.local");
  loadLocalEnvFile(".env");

  const { checkGoogleWorkspaceHealth } = await import("../src/services/google-workspace.service");
  const report = await checkGoogleWorkspaceHealth();

  console.log(JSON.stringify(report, null, 2));

  if (report.overallStatus === "error") {
    process.exitCode = 1;
  }
}

void main();
