import "server-only";
import { getServerEnv } from "@/config/env";
import { workspacePublicCache } from "@/lib/cache/memory-cache";
import {
  batchUpdateDocument,
  createDocument,
  getDocument,
} from "@/lib/google/docs.client";
import {
  deserializeDocsToContent,
  getDocumentEndIndex,
  serializeContentToDocsRequests,
  type BlogContentDocument,
  type DeserializedDocsResult,
} from "@/lib/google/docs-serializer";
import { moveFileToFolder } from "@/lib/google/drive.client";

const EMPTY_DOC_CONTENT: BlogContentDocument = {
  schemaVersion: 1,
  blocks: [{ type: "paragraph", runs: [{ text: "" }] }],
};

export async function createContentDocument(options: {
  title: string;
  targetFolderId?: string;
  initialContent?: BlogContentDocument;
}): Promise<{ documentId: string; deserialized: DeserializedDocsResult }> {
  const created = await createDocument(options.title);
  const documentId = created.documentId;
  if (!documentId) {
    throw new Error("Google Docs API did not return a documentId.");
  }

  if (options.targetFolderId) {
    await moveFileToFolder(documentId, options.targetFolderId);
  }

  const content = options.initialContent ?? EMPTY_DOC_CONTENT;
  const requests = serializeContentToDocsRequests(content, 1);
  if (requests.length > 0) {
    await batchUpdateDocument(documentId, requests);
  }

  const doc = await getDocument(documentId);
  const deserialized = deserializeDocsToContent(doc);
  return { documentId, deserialized };
}

export async function readContentDocument(
  documentId: string,
  options: { usePublicCache?: boolean } = {}
): Promise<DeserializedDocsResult> {
  const cacheKey = `doc:${documentId}`;
  if (options.usePublicCache) {
    const cached = workspacePublicCache.get<DeserializedDocsResult>(cacheKey);
    if (cached) return cached;
  }

  const doc = await getDocument(documentId);
  const result = deserializeDocsToContent(doc);

  if (options.usePublicCache) {
    const ttl = getServerEnv().PUBLIC_CACHE_TTL_SECONDS;
    workspacePublicCache.set(cacheKey, result, ttl);
  }

  return result;
}

export async function writeContentDocument(
  documentId: string,
  content: BlogContentDocument
): Promise<DeserializedDocsResult> {
  const current = await getDocument(documentId);
  const endIndex = getDocumentEndIndex(current);
  const requests = serializeContentToDocsRequests(content, endIndex);

  if (requests.length > 0) {
    await batchUpdateDocument(documentId, requests);
  }

  workspacePublicCache.invalidatePrefix(`doc:${documentId}`);
  const updated = await getDocument(documentId);
  return deserializeDocsToContent(updated);
}
