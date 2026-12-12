import type { docs_v1 } from "googleapis";
import { slugify } from "@/lib/utils";

export interface InlineRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  code?: boolean;
  strikethrough?: boolean;
  linkHref?: string;
}

export type ContentBlock =
  | { type: "paragraph"; runs: InlineRun[] }
  | { type: "heading"; level: 1 | 2 | 3 | 4 | 5 | 6; runs: InlineRun[] }
  | { type: "bulletList"; items: InlineRun[][] }
  | { type: "orderedList"; items: InlineRun[][] }
  | { type: "blockquote"; runs: InlineRun[] }
  | { type: "codeBlock"; language: string; code: string }
  | { type: "image"; mediaId: string; alt: string; caption?: string }
  | { type: "embed"; url: string; provider?: string }
  | { type: "pdfDownload"; mediaId: string; label: string }
  | { type: "divider" };

export interface BlogContentDocument {
  schemaVersion: 1;
  blocks: ContentBlock[];
}

export interface TocHeading {
  id: string;
  level: 1 | 2 | 3 | 4 | 5 | 6;
  text: string;
}

export interface DeserializedDocsResult {
  document: BlogContentDocument;
  warnings: string[];
  plainText: string;
  wordCount: number;
  readingTimeMinutes: number;
  toc: TocHeading[];
}

interface TextSegmentMeta {
  startIndex: number;
  endIndex: number;
  run: InlineRun;
}

interface ParagraphMeta {
  startIndex: number;
  endIndex: number;
  namedStyleType?:
    | "NORMAL_TEXT"
    | "HEADING_1"
    | "HEADING_2"
    | "HEADING_3"
    | "HEADING_4"
    | "HEADING_5"
    | "HEADING_6";
  bulletPreset?: "BULLET_DISC_CIRCLE_SQUARE" | "NUMBERED_DECIMAL_ALPHA_ROMAN";
  isQuote?: boolean;
}

export function runsToPlainText(runs: InlineRun[]): string {
  return runs.map((r) => r.text).join("");
}

export function getDocumentEndIndex(doc: docs_v1.Schema$Document): number {
  const content = doc.body?.content ?? [];
  const lastElement = content[content.length - 1];
  return lastElement?.endIndex ?? 1;
}

/**
 * Serializes a structured BlogContentDocument AST into deterministic Google Docs API batchUpdate requests.
 * Replaces existing document body content when currentEndIndex > 2.
 */
export function serializeContentToDocsRequests(
  content: BlogContentDocument,
  currentEndIndex = 1
): docs_v1.Schema$Request[] {
  const requests: docs_v1.Schema$Request[] = [];

  if (currentEndIndex > 2) {
    requests.push({
      deleteContentRange: {
        range: {
          startIndex: 1,
          endIndex: currentEndIndex - 1,
        },
      },
    });
  }

  let cursor = 1;
  let fullText = "";
  const textSegments: TextSegmentMeta[] = [];
  const paragraphs: ParagraphMeta[] = [];

  const appendParagraph = (
    runs: InlineRun[],
    options: Omit<ParagraphMeta, "startIndex" | "endIndex"> = {}
  ) => {
    const startIndex = cursor;
    const safeRuns = runs.length > 0 ? runs : [{ text: "" }];

    for (const run of safeRuns) {
      const cleanText = run.text.replace(/\r?\n/g, " ");
      if (cleanText.length > 0) {
        const segStart = cursor;
        fullText += cleanText;
        cursor += cleanText.length;
        textSegments.push({
          startIndex: segStart,
          endIndex: cursor,
          run: { ...run, text: cleanText },
        });
      }
    }

    fullText += "\n";
    cursor += 1;

    paragraphs.push({
      startIndex,
      endIndex: cursor,
      ...options,
    });
  };

  for (const block of content.blocks) {
    switch (block.type) {
      case "paragraph":
        appendParagraph(block.runs, { namedStyleType: "NORMAL_TEXT" });
        break;
      case "heading":
        appendParagraph(block.runs, { namedStyleType: `HEADING_${block.level}` });
        break;
      case "blockquote":
        appendParagraph(block.runs, { namedStyleType: "NORMAL_TEXT", isQuote: true });
        break;
      case "bulletList":
        for (const itemRuns of block.items) {
          appendParagraph(itemRuns, {
            namedStyleType: "NORMAL_TEXT",
            bulletPreset: "BULLET_DISC_CIRCLE_SQUARE",
          });
        }
        break;
      case "orderedList":
        for (const itemRuns of block.items) {
          appendParagraph(itemRuns, {
            namedStyleType: "NORMAL_TEXT",
            bulletPreset: "NUMBERED_DECIMAL_ALPHA_ROMAN",
          });
        }
        break;
      case "codeBlock": {
        const header = `[block:code lang=${encodeURIComponent(block.language || "text")}]`;
        appendParagraph([{ text: header, code: true }], { namedStyleType: "NORMAL_TEXT" });
        for (const line of block.code.split(/\r?\n/)) {
          appendParagraph([{ text: line, code: true }], { namedStyleType: "NORMAL_TEXT" });
        }
        appendParagraph([{ text: "[/block:code]", code: true }], {
          namedStyleType: "NORMAL_TEXT",
        });
        break;
      }
      case "image": {
        const meta = JSON.stringify({
          mediaId: block.mediaId,
          alt: block.alt,
          caption: block.caption ?? "",
        });
        appendParagraph([{ text: `[block:image ${meta}]` }], { namedStyleType: "NORMAL_TEXT" });
        break;
      }
      case "embed": {
        const meta = JSON.stringify({
          url: block.url,
          provider: block.provider ?? "",
        });
        appendParagraph([{ text: `[block:embed ${meta}]` }], { namedStyleType: "NORMAL_TEXT" });
        break;
      }
      case "pdfDownload": {
        const meta = JSON.stringify({
          mediaId: block.mediaId,
          label: block.label,
        });
        appendParagraph([{ text: `[block:pdf ${meta}]` }], { namedStyleType: "NORMAL_TEXT" });
        break;
      }
      case "divider":
        appendParagraph([{ text: "---" }], { namedStyleType: "NORMAL_TEXT" });
        break;
    }
  }

  if (fullText.length === 0) {
    return requests;
  }

  requests.push({
    insertText: {
      location: { index: 1 },
      text: fullText,
    },
  });

  for (const para of paragraphs) {
    if (para.namedStyleType && para.namedStyleType !== "NORMAL_TEXT") {
      requests.push({
        updateParagraphStyle: {
          range: { startIndex: para.startIndex, endIndex: para.endIndex },
          paragraphStyle: { namedStyleType: para.namedStyleType },
          fields: "namedStyleType",
        },
      });
    }

    if (para.isQuote) {
      requests.push({
        updateParagraphStyle: {
          range: { startIndex: para.startIndex, endIndex: para.endIndex },
          paragraphStyle: {
            indentStart: { magnitude: 18, unit: "PT" },
            borderLeft: {
              color: { color: { rgbColor: { red: 0.65, green: 0.68, blue: 0.74 } } },
              width: { magnitude: 2, unit: "PT" },
              padding: { magnitude: 8, unit: "PT" },
              dashStyle: "SOLID",
            },
          },
          fields: "indentStart,borderLeft",
        },
      });
    }

    if (para.bulletPreset) {
      requests.push({
        createParagraphBullets: {
          range: { startIndex: para.startIndex, endIndex: para.endIndex },
          bulletPreset: para.bulletPreset,
        },
      });
    }
  }

  for (const seg of textSegments) {
    const { run } = seg;
    const hasFormatting =
      Boolean(run.bold) ||
      Boolean(run.italic) ||
      Boolean(run.code) ||
      Boolean(run.strikethrough) ||
      Boolean(run.linkHref);

    if (!hasFormatting) continue;

    const textStyle: docs_v1.Schema$TextStyle = {};
    const fields: string[] = [];

    if (run.bold) {
      textStyle.bold = true;
      fields.push("bold");
    }
    if (run.italic) {
      textStyle.italic = true;
      fields.push("italic");
    }
    if (run.strikethrough) {
      textStyle.strikethrough = true;
      fields.push("strikethrough");
    }
    if (run.code) {
      textStyle.weightedFontFamily = { fontFamily: "Roboto Mono" };
      fields.push("weightedFontFamily");
    }
    if (run.linkHref) {
      textStyle.link = { url: run.linkHref };
      fields.push("link");
    }

    requests.push({
      updateTextStyle: {
        range: { startIndex: seg.startIndex, endIndex: seg.endIndex },
        textStyle,
        fields: fields.join(","),
      },
    });
  }

  return requests;
}

function extractInlineRuns(paragraph: docs_v1.Schema$Paragraph): InlineRun[] {
  const runs: InlineRun[] = [];
  for (const element of paragraph.elements ?? []) {
    const rawContent = element.textRun?.content;
    if (!rawContent) continue;

    const text = rawContent.replace(/\n$/, "");
    if (!text) continue;

    const style = element.textRun?.textStyle;
    const isCode = style?.weightedFontFamily?.fontFamily?.toLowerCase().includes("mono") ?? false;

    const run: InlineRun = { text };
    if (style?.bold) run.bold = true;
    if (style?.italic) run.italic = true;
    if (style?.strikethrough) run.strikethrough = true;
    if (isCode) run.code = true;
    if (style?.link?.url) run.linkHref = style.link.url;
    runs.push(run);
  }
  return runs;
}

function parseHeadingLevel(
  namedStyleType: string | null | undefined
): (1 | 2 | 3 | 4 | 5 | 6) | null {
  switch (namedStyleType) {
    case "HEADING_1":
      return 1;
    case "HEADING_2":
      return 2;
    case "HEADING_3":
      return 3;
    case "HEADING_4":
      return 4;
    case "HEADING_5":
      return 5;
    case "HEADING_6":
      return 6;
    default:
      return null;
  }
}

function isOrderedList(
  doc: docs_v1.Schema$Document,
  bullet: docs_v1.Schema$Bullet
): boolean {
  const listId = bullet.listId;
  const level = bullet.nestingLevel ?? 0;
  if (!listId) return false;

  const list = doc.lists?.[listId];
  const glyphType = list?.listProperties?.nestingLevels?.[level]?.glyphType;
  return Boolean(
    glyphType &&
      glyphType !== "GLYPH_TYPE_UNSPECIFIED" &&
      !glyphType.includes("BULLET")
  );
}

/**
 * Reconstructs BlogContentDocument, TOC, word count, reading time, and safety warnings
 * from a Google Docs API Document payload.
 */
export function deserializeDocsToContent(
  doc: docs_v1.Schema$Document
): DeserializedDocsResult {
  const blocks: ContentBlock[] = [];
  const warnings: string[] = [];
  const toc: TocHeading[] = [];
  const plainParts: string[] = [];

  const bodyContent = doc.body?.content ?? [];
  let inCodeBlock = false;
  let codeLanguage = "text";
  let codeLines: string[] = [];

  const flushPendingList = (
    listType: "bulletList" | "orderedList",
    runs: InlineRun[]
  ) => {
    const prev = blocks[blocks.length - 1];
    if (prev && prev.type === listType) {
      prev.items.push(runs);
    } else {
      blocks.push({ type: listType, items: [runs] });
    }
  };

  for (const structural of bodyContent) {
    if (structural.table) {
      warnings.push("Unsupported native Google Docs table encountered; skipped in block AST.");
      continue;
    }

    const paragraph = structural.paragraph;
    if (!paragraph) continue;

    const runs = extractInlineRuns(paragraph);
    const lineText = runsToPlainText(runs);
    const trimmed = lineText.trim();

    if (inCodeBlock) {
      if (trimmed === "[/block:code]") {
        blocks.push({
          type: "codeBlock",
          language: codeLanguage,
          code: codeLines.join("\n"),
        });
        plainParts.push(codeLines.join(" "));
        inCodeBlock = false;
        codeLines = [];
        codeLanguage = "text";
      } else {
        codeLines.push(lineText);
      }
      continue;
    }

    const codeStartMatch = /^\[block:code lang=([^\]]+)\]$/.exec(trimmed);
    if (codeStartMatch) {
      inCodeBlock = true;
      codeLanguage = decodeURIComponent(codeStartMatch[1] ?? "text");
      codeLines = [];
      continue;
    }

    const imageMatch = /^\[block:image (.+)\]$/.exec(trimmed);
    if (imageMatch) {
      try {
        const parsed = JSON.parse(imageMatch[1] ?? "{}") as {
          mediaId?: string;
          alt?: string;
          caption?: string;
        };
        if (parsed.mediaId) {
          blocks.push({
            type: "image",
            mediaId: parsed.mediaId,
            alt: parsed.alt ?? "",
            caption: parsed.caption || undefined,
          });
          continue;
        }
      } catch {
        warnings.push("Malformed [block:image] metadata marker rendered as paragraph.");
      }
    }

    const embedMatch = /^\[block:embed (.+)\]$/.exec(trimmed);
    if (embedMatch) {
      try {
        const parsed = JSON.parse(embedMatch[1] ?? "{}") as {
          url?: string;
          provider?: string;
        };
        if (parsed.url) {
          blocks.push({
            type: "embed",
            url: parsed.url,
            provider: parsed.provider || undefined,
          });
          continue;
        }
      } catch {
        warnings.push("Malformed [block:embed] metadata marker rendered as paragraph.");
      }
    }

    const pdfMatch = /^\[block:pdf (.+)\]$/.exec(trimmed);
    if (pdfMatch) {
      try {
        const parsed = JSON.parse(pdfMatch[1] ?? "{}") as {
          mediaId?: string;
          label?: string;
        };
        if (parsed.mediaId) {
          blocks.push({
            type: "pdfDownload",
            mediaId: parsed.mediaId,
            label: parsed.label ?? "Download PDF",
          });
          continue;
        }
      } catch {
        warnings.push("Malformed [block:pdf] metadata marker rendered as paragraph.");
      }
    }

    if (trimmed === "---") {
      blocks.push({ type: "divider" });
      continue;
    }

    if (runs.length === 0 && !paragraph.bullet) {
      continue;
    }

    if (paragraph.bullet) {
      const listType = isOrderedList(doc, paragraph.bullet)
        ? "orderedList"
        : "bulletList";
      flushPendingList(listType, runs);
      plainParts.push(lineText);
      continue;
    }

    const headingLevel = parseHeadingLevel(paragraph.paragraphStyle?.namedStyleType);
    if (headingLevel) {
      blocks.push({ type: "heading", level: headingLevel, runs });
      plainParts.push(lineText);
      toc.push({
        id: slugify(lineText) || `heading-${toc.length + 1}`,
        level: headingLevel,
        text: lineText,
      });
      continue;
    }

    const isQuote =
      Boolean(paragraph.paragraphStyle?.borderLeft?.width?.magnitude) ||
      (paragraph.paragraphStyle?.indentStart?.magnitude ?? 0) >= 16;

    if (isQuote) {
      blocks.push({ type: "blockquote", runs });
      plainParts.push(lineText);
      continue;
    }

    blocks.push({ type: "paragraph", runs });
    plainParts.push(lineText);
  }

  if (inCodeBlock) {
    warnings.push("Unclosed [block:code] block recovered safely.");
    blocks.push({
      type: "codeBlock",
      language: codeLanguage,
      code: codeLines.join("\n"),
    });
  }

  const plainText = plainParts.join(" ").replace(/\s+/g, " ").trim();
  const wordCount = plainText ? plainText.split(" ").length : 0;
  const readingTimeMinutes = Math.max(1, Math.ceil(wordCount / 200));

  return {
    document: {
      schemaVersion: 1,
      blocks,
    },
    warnings,
    plainText,
    wordCount,
    readingTimeMinutes,
    toc,
  };
}
