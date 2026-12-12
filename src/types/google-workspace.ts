export type GoogleAuthMode = "oauth" | "service_account";

export type ServiceCheckStatus = "healthy" | "degraded" | "unconfigured" | "error";

export interface GoogleServiceProbeResult {
  service: "auth" | "sheets" | "docs" | "drive";
  status: ServiceCheckStatus;
  latencyMs: number;
  message: string;
  details?: Record<string, string | number | boolean | string[]>;
}

export interface GoogleWorkspaceHealthReport {
  overallStatus: ServiceCheckStatus;
  timestamp: string;
  authMode: GoogleAuthMode;
  configured: boolean;
  missingEnvKeys: string[];
  services: {
    auth: GoogleServiceProbeResult;
    sheets: GoogleServiceProbeResult;
    docs: GoogleServiceProbeResult;
    drive: GoogleServiceProbeResult;
  };
}

export interface RetryPolicyOptions {
  maxRetries: number;
  baseDelayMs: number;
  maxDelayMs?: number;
  operationName: string;
}

export interface GoogleApiErrorInfo {
  statusCode?: number;
  reason?: string;
  message: string;
  retryable: boolean;
}
