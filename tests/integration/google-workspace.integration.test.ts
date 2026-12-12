import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { checkGoogleWorkspaceConfig, resetServerEnvCache } from "@/config/env";
import { resetGoogleAuthClient } from "@/lib/google/auth";
import { ConcurrencyConflictError } from "@/lib/google/concurrency";
import { ensureDriveFolder, trashDriveFile } from "@/lib/google/drive.client";
import { validateWorkbookSchema } from "@/lib/google/migrations";
import { provisionGoogleWorkspace } from "@/lib/google/provisioning";
import { DuplicateSlugError } from "@/repositories/base.repository";
import { postsRepository } from "@/repositories/posts.repository";
import { categoriesRepository } from "@/repositories/taxonomy.repository";
import { usersRepository } from "@/repositories/users.repository";
import { createContentDocument, readContentDocument, writeContentDocument } from "@/services/docs-content.service";
import { runWorkspaceIntegrityCheck } from "@/services/integrity.service";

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

loadEnvFile(".env.local");
resetServerEnvCache();
resetGoogleAuthClient();

const configCheck = checkGoogleWorkspaceConfig();
const hasAuthCredentials = configCheck.missingKeys.every(
  (k) => k === "GOOGLE_SPREADSHEET_ID" || k === "GOOGLE_DRIVE_ROOT_FOLDER_ID"
);

describe.skipIf(!hasAuthCredentials)(
  "Google Workspace live data-layer integration",
  () => {
    let testFolderId: string | undefined;
    let testSpreadsheetId: string | undefined;
    let testDocId: string | undefined;

    beforeAll(async () => {
      const parentId =
        process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID &&
        !process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID.startsWith("your-")
          ? process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID
          : undefined;

      if (parentId) {
        testFolderId = await ensureDriveFolder(
          `WorkspacePress-IntegrationTest-${Date.now()}`,
          parentId
        );
      }

      const provisioned = await provisionGoogleWorkspace({
        rootFolderId: testFolderId,
        rootFolderName: `WorkspacePress-IntegrationTest-${Date.now()}`,
        spreadsheetTitle: `WorkspacePress Test Sheet ${Date.now()}`,
      });
      testFolderId = provisioned.rootFolderId;
      testSpreadsheetId = provisioned.spreadsheetId;
    }, 120_000);

    afterAll(async () => {
      if (testDocId) {
        await trashDriveFile(testDocId).catch(() => undefined);
      }
      if (testSpreadsheetId) {
        await trashDriveFile(testSpreadsheetId).catch(() => undefined);
      }
      if (testFolderId) {
        await trashDriveFile(testFolderId).catch(() => undefined);
      }
    }, 60_000);

    it("validates all 21 workbook tabs after provisioning", async () => {
      const validation = await validateWorkbookSchema(testSpreadsheetId);
      expect(validation.valid).toBe(true);
      expect(validation.missingTabs).toEqual([]);
      expect(validation.checkedTabs).toBe(21);
    }, 30_000);

    it("round-trips Google Docs content serialization and deserialization", async () => {
      const created = await createContentDocument({
        title: "Integration Test Article",
        targetFolderId: testFolderId,
        initialContent: {
          schemaVersion: 1,
          blocks: [
            { type: "heading", level: 2, runs: [{ text: "Live Docs Test" }] },
            {
              type: "paragraph",
              runs: [
                { text: "Verified " },
                { text: "Google Docs", bold: true },
                { text: " persistence." },
              ],
            },
          ],
        },
      });
      testDocId = created.documentId;

      const updated = await writeContentDocument(testDocId, {
        schemaVersion: 1,
        blocks: [
          { type: "heading", level: 2, runs: [{ text: "Updated Section" }] },
          { type: "codeBlock", language: "ts", code: "export const live = true;" },
        ],
      });

      expect(updated.toc).toEqual([{ id: "updated-section", level: 2, text: "Updated Section" }]);
      expect(updated.document.blocks[1]).toEqual({
        type: "codeBlock",
        language: "ts",
        code: "export const live = true;",
      });

      const reread = await readContentDocument(testDocId);
      expect(reread.document.blocks).toEqual(updated.document.blocks);
    }, 60_000);

    it("enforces repository CRUD, duplicate slug check, formula escaping, optimistic concurrency, and integrity", async () => {
      const user = await usersRepository.create(
        {
          email: "integration-author@example.com",
          displayName: "=SUM(1,2) Author",
          status: "active",
          authProvider: "google",
        },
        testSpreadsheetId
      );
      expect(user.email).toBe("integration-author@example.com");

      const category = await categoriesRepository.create(
        {
          name: "Engineering",
          slug: "engineering",
          description: "Technical articles",
        },
        testSpreadsheetId
      );

      const post = await postsRepository.create(
        {
          title: "Hello Google Sheets",
          slug: "hello-google-sheets",
          contentDocId: testDocId ?? "test-doc-id",
          authorId: user.id,
          categoryIds: [category.id],
          status: "published",
          visibility: "public",
          publishedAt: new Date().toISOString(),
        },
        testSpreadsheetId
      );

      await expect(
        postsRepository.create(
          {
            title: "Duplicate",
            slug: "hello-google-sheets",
            contentDocId: "doc-2",
            authorId: user.id,
          },
          testSpreadsheetId
        )
      ).rejects.toBeInstanceOf(DuplicateSlugError);

      const updatedPost = await postsRepository.update(
        post.id,
        { title: "Hello Google Sheets v2", expectedVersion: 1 },
        testSpreadsheetId
      );
      expect(updatedPost.version).toBe(2);

      await expect(
        postsRepository.update(
          post.id,
          { title: "Stale Write", expectedVersion: 1 },
          testSpreadsheetId
        )
      ).rejects.toBeInstanceOf(ConcurrencyConflictError);

      const integrity = await runWorkspaceIntegrityCheck(testSpreadsheetId);
      expect(integrity.healthy).toBe(true);
      expect(integrity.counts.posts).toBe(1);
      expect(integrity.counts.categories).toBe(1);
    }, 60_000);
  }
);
