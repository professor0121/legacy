import { existsSync, readFileSync } from "node:fs";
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

async function main(): Promise<void> {
  loadEnvFile(".env.local");
  loadEnvFile(".env");

  const { runSchemaMigrations, validateWorkbookSchema } = await import(
    "../src/lib/google/migrations"
  );

  const migration = await runSchemaMigrations(undefined, "CLI schema migration");
  const validation = await validateWorkbookSchema();

  console.log(JSON.stringify({ migration, validation }, null, 2));
  if (!validation.valid) {
    process.exitCode = 1;
  }
}

void main();
