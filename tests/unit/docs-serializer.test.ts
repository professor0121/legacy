import type { docs_v1 } from "googleapis";
import { describe, expect, it } from "vitest";
import {
  deserializeDocsToContent,
  serializeContentToDocsRequests,
  type BlogContentDocument,
} from "@/lib/google/docs-serializer";

function simulateGoogleDocFromRequests(
  requests: docs_v1.Schema$Request[]
): docs_v1.Schema$Document {
  const insertReq = requests.find((r) => r.insertText);
  const fullText = insertReq?.insertText?.text ?? "";
  const lines = fullText.split("\n");
  if (lines[lines.length - 1] === "") {
    lines.pop();
  }

  let cursor = 1;
  const content: docs_v1.Schema$StructuralElement[] = [];

  for (const line of lines) {
    const startIndex = cursor;
    const endIndex = cursor + line.length + 1;

    const paraStyleReq = requests.find(
      (r) =>
        r.updateParagraphStyle?.range?.startIndex === startIndex &&
        r.updateParagraphStyle?.range?.endIndex === endIndex
    );
    const bulletReq = requests.find(
      (r) =>
        r.createParagraphBullets?.range?.startIndex === startIndex &&
        r.createParagraphBullets?.range?.endIndex === endIndex
    );

    const textStyleReqs = requests.filter((r) => {
      const s = r.updateTextStyle?.range?.startIndex;
      const e = r.updateTextStyle?.range?.endIndex;
      return typeof s === "number" && typeof e === "number" && s >= startIndex && e <= endIndex - 1;
    });

    const elements: docs_v1.Schema$ParagraphElement[] = [];
    if (textStyleReqs.length === 0) {
      elements.push({ textRun: { content: `${line}\n` } });
    } else {
      let pos = startIndex;
      for (const req of textStyleReqs) {
        const segStart = req.updateTextStyle?.range?.startIndex ?? pos;
        const segEnd = req.updateTextStyle?.range?.endIndex ?? segStart;
        if (segStart > pos) {
          elements.push({
            textRun: { content: line.slice(pos - startIndex, segStart - startIndex) },
          });
        }
        elements.push({
          textRun: {
            content: line.slice(segStart - startIndex, segEnd - startIndex),
            textStyle: req.updateTextStyle?.textStyle,
          },
        });
        pos = segEnd;
      }
      if (pos < endIndex - 1) {
        elements.push({
          textRun: { content: `${line.slice(pos - startIndex)}\n` },
        });
      } else {
        elements.push({ textRun: { content: "\n" } });
      }
    }

    content.push({
      startIndex,
      endIndex,
      paragraph: {
        elements,
        paragraphStyle: paraStyleReq?.updateParagraphStyle?.paragraphStyle,
        bullet: bulletReq
          ? {
              listId:
                bulletReq.createParagraphBullets?.bulletPreset === "NUMBERED_DECIMAL_ALPHA_ROMAN"
                  ? "list-ordered"
                  : "list-bullet",
              nestingLevel: 0,
            }
          : undefined,
      },
    });

    cursor = endIndex;
  }

  return {
    title: "Simulated Doc",
    lists: {
      "list-bullet": {
        listProperties: { nestingLevels: [{ glyphType: "BULLET" }] },
      },
      "list-ordered": {
        listProperties: { nestingLevels: [{ glyphType: "DECIMAL" }] },
      },
    },
    body: { content },
  };
}

describe("Google Docs content serializer and deserializer", () => {
  it("round-trips rich blocks, headings TOC, inline formatting, and custom markers", () => {
    const ast: BlogContentDocument = {
      schemaVersion: 1,
      blocks: [
        { type: "heading", level: 2, runs: [{ text: "Architecture Overview" }] },
        {
          type: "paragraph",
          runs: [
            { text: "Read the " },
            { text: "documentation", bold: true, linkHref: "https://example.com/docs" },
            { text: " carefully." },
          ],
        },
        { type: "bulletList", items: [[{ text: "Sheets" }], [{ text: "Docs" }]] },
        { type: "orderedList", items: [[{ text: "Step one" }], [{ text: "Step two" }]] },
        { type: "blockquote", runs: [{ text: "Security first." }] },
        { type: "codeBlock", language: "ts", code: "const ok = true;\nconsole.log(ok);" },
        { type: "image", mediaId: "media-1", alt: "Diagram", caption: "Flow" },
        { type: "pdfDownload", mediaId: "pdf-1", label: "Whitepaper" },
        { type: "divider" },
      ],
    };

    const requests = serializeContentToDocsRequests(ast, 1);
    const simulatedDoc = simulateGoogleDocFromRequests(requests);
    const result = deserializeDocsToContent(simulatedDoc);

    expect(result.warnings).toEqual([]);
    expect(result.toc).toEqual([
      { id: "architecture-overview", level: 2, text: "Architecture Overview" },
    ]);
    expect(result.document.blocks).toHaveLength(9);
    expect(result.document.blocks[0]).toEqual({
      type: "heading",
      level: 2,
      runs: [{ text: "Architecture Overview" }],
    });
    expect(result.document.blocks[5]).toEqual({
      type: "codeBlock",
      language: "ts",
      code: "const ok = true;\nconsole.log(ok);",
    });
    expect(result.document.blocks[6]).toEqual({
      type: "image",
      mediaId: "media-1",
      alt: "Diagram",
      caption: "Flow",
    });
    expect(result.wordCount).toBeGreaterThan(5);
    expect(result.readingTimeMinutes).toBe(1);
  });

  it("emits clear warnings for unsupported native Google Docs tables", () => {
    const docWithTable: docs_v1.Schema$Document = {
      body: {
        content: [
          {
            table: { rows: 1, columns: 1 },
          },
          {
            paragraph: {
              elements: [{ textRun: { content: "After table\n" } }],
            },
          },
        ],
      },
    };

    const result = deserializeDocsToContent(docWithTable);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toMatch(/Unsupported native Google Docs table/);
    expect(result.document.blocks).toEqual([
      { type: "paragraph", runs: [{ text: "After table" }] },
    ]);
  });
});
