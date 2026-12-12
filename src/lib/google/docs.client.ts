import "server-only";
import { google, type docs_v1 } from "googleapis";
import { checkGoogleWorkspaceConfig, getServerEnv } from "@/config/env";
import { getGoogleAuthClient } from "@/lib/google/auth";
import { withGoogleRetry } from "@/lib/google/retry";
import { listFilesInFolder } from "@/lib/google/drive.client";
import type { GoogleServiceProbeResult } from "@/types/google-workspace";

export function getDocsClient(): docs_v1.Docs {
  const auth = getGoogleAuthClient();
  return google.docs({ version: "v1", auth });
}

function retryOptions(operationName: string) {
  const env = getServerEnv();
  return {
    operationName,
    maxRetries: env.GOOGLE_API_MAX_RETRIES,
    baseDelayMs: env.GOOGLE_API_RETRY_BASE_MS,
  };
}

export async function getDocument(documentId: string): Promise<docs_v1.Schema$Document> {
  const docs = getDocsClient();
  const response = await withGoogleRetry(
    () => docs.documents.get({ documentId }),
    retryOptions("docs.getDocument")
  );
  return response.data;
}

export async function createDocument(title: string): Promise<docs_v1.Schema$Document> {
  const docs = getDocsClient();
  const response = await withGoogleRetry(
    () =>
      docs.documents.create({
        requestBody: {
          title,
        },
      }),
    retryOptions("docs.createDocument")
  );
  return response.data;
}

export async function batchUpdateDocument(
  documentId: string,
  requests: docs_v1.Schema$Request[]
): Promise<docs_v1.Schema$BatchUpdateDocumentResponse> {
  const docs = getDocsClient();
  const response = await withGoogleRetry(
    () =>
      docs.documents.batchUpdate({
        documentId,
        requestBody: {
          requests,
        },
      }),
    retryOptions("docs.batchUpdateDocument")
  );
  return response.data;
}

/**
 * Probes Google Docs API availability. When a sample document exists inside the
 * configured Drive folder (or is explicitly passed), executes a real documents.get read.
 */
export async function probeDocsConnection(
  sampleDocumentId?: string
): Promise<GoogleServiceProbeResult> {
  const start = Date.now();
  const config = checkGoogleWorkspaceConfig();
  const env = getServerEnv();

  const authMissing = config.missingKeys.filter(
    (k) => k !== "GOOGLE_SPREADSHEET_ID" && k !== "GOOGLE_DRIVE_ROOT_FOLDER_ID"
  );

  if (authMissing.length > 0) {
    return {
      service: "docs",
      status: "unconfigured",
      latencyMs: Date.now() - start,
      message: "Google Docs API credentials not configured.",
    };
  }

  try {
    let targetDocId = sampleDocumentId;
    const driveFolderConfigured = !config.missingKeys.includes("GOOGLE_DRIVE_ROOT_FOLDER_ID");

    if (!targetDocId && driveFolderConfigured && env.GOOGLE_DRIVE_ROOT_FOLDER_ID) {
      const files = await listFilesInFolder(env.GOOGLE_DRIVE_ROOT_FOLDER_ID, {
        mimeType: "application/vnd.google-apps.document",
        pageSize: 1,
      });
      targetDocId = files[0]?.id ?? undefined;
    }

    if (targetDocId) {
      const doc = await getDocument(targetDocId);
      return {
        service: "docs",
        status: "healthy",
        latencyMs: Date.now() - start,
        message: `Connected to Google Docs API (verified read on "${doc.title ?? "Untitled"}").`,
        details: {
          verifiedRead: true,
          sampleDocTitle: doc.title ?? "Untitled",
        },
      };
    }

    // Initialize client & ensure auth works even when no sample document exists yet.
    getDocsClient();
    return {
      service: "docs",
      status: "healthy",
      latencyMs: Date.now() - start,
      message:
        "Google Docs API client initialized (no sample document found in root folder yet for read probe).",
      details: {
        verifiedRead: false,
      },
    };
  } catch (error) {
    return {
      service: "docs",
      status: "error",
      latencyMs: Date.now() - start,
      message: error instanceof Error ? error.message : "Failed to connect to Google Docs API.",
    };
  }
}
