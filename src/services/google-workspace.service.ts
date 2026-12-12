import "server-only";
import { checkGoogleWorkspaceConfig } from "@/config/env";
import { probeGoogleAuth } from "@/lib/google/auth";
import { probeDocsConnection } from "@/lib/google/docs.client";
import { probeDriveConnection } from "@/lib/google/drive.client";
import { probeSheetsConnection } from "@/lib/google/sheets.client";
import type {
  GoogleServiceProbeResult,
  GoogleWorkspaceHealthReport,
  ServiceCheckStatus,
} from "@/types/google-workspace";

function computeOverallStatus(
  results: GoogleServiceProbeResult[]
): ServiceCheckStatus {
  if (results.some((r) => r.status === "error")) {
    return "error";
  }
  if (results.some((r) => r.status === "degraded")) {
    return "degraded";
  }
  if (results.every((r) => r.status === "unconfigured")) {
    return "unconfigured";
  }
  if (results.some((r) => r.status === "unconfigured")) {
    return "degraded";
  }
  return "healthy";
}

/**
 * Runs diagnostic probes across Google Auth, Sheets, Docs, and Drive APIs.
 * Never exposes tokens, secrets, or raw credentials in the response.
 */
export async function checkGoogleWorkspaceHealth(): Promise<GoogleWorkspaceHealthReport> {
  const config = checkGoogleWorkspaceConfig();

  const auth = await probeGoogleAuth();
  const [sheets, drive, docs] = await Promise.all([
    probeSheetsConnection(),
    probeDriveConnection(),
    probeDocsConnection(),
  ]);

  const overallStatus = computeOverallStatus([auth, sheets, docs, drive]);

  return {
    overallStatus,
    timestamp: new Date().toISOString(),
    authMode: config.authMode,
    configured: config.configured,
    missingEnvKeys: config.missingKeys,
    services: {
      auth,
      sheets,
      docs,
      drive,
    },
  };
}
