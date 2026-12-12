import type { BlogContentDocument, ContentBlock, InlineRun } from "@/lib/google/docs-serializer";

export interface TipTapMark {
  type: string;
  attrs?: Record<string, unknown>;
}

export interface TipTapNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: TipTapNode[];
  marks?: TipTapMark[];
  text?: string;
}

function tipTapTextNodesToRuns(nodes: TipTapNode[] = []): InlineRun[] {
  const runs: InlineRun[] = [];
  for (const node of nodes) {
    if (node.type === "hardBreak") {
      runs.push({ text: " " });
      continue;
    }
    if (node.type !== "text" || !node.text) continue;

    const run: InlineRun = { text: node.text };
    for (const mark of node.marks ?? []) {
      if (mark.type === "bold") run.bold = true;
      if (mark.type === "italic") run.italic = true;
      if (mark.type === "code") run.code = true;
      if (mark.type === "strike") run.strikethrough = true;
      if (mark.type === "link" && typeof mark.attrs?.href === "string") {
        run.linkHref = mark.attrs.href;
      }
    }
    runs.push(run);
  }
  return runs;
}

function runsToTipTapTextNodes(runs: InlineRun[]): TipTapNode[] {
  return runs
    .filter((r) => r.text.length > 0)
    .map((run) => {
      const marks: TipTapMark[] = [];
      if (run.bold) marks.push({ type: "bold" });
      if (run.italic) marks.push({ type: "italic" });
      if (run.code) marks.push({ type: "code" });
      if (run.strikethrough) marks.push({ type: "strike" });
      if (run.linkHref) marks.push({ type: "link", attrs: { href: run.linkHref } });

      return marks.length > 0
        ? { type: "text", text: run.text, marks }
        : { type: "text", text: run.text };
    });
}

function extractListItemRuns(listNode: TipTapNode): InlineRun[][] {
  const items: InlineRun[][] = [];
  for (const item of listNode.content ?? []) {
    if (item.type !== "listItem") continue;
    const runs: InlineRun[] = [];
    for (const child of item.content ?? []) {
      if (child.type === "paragraph") {
        runs.push(...tipTapTextNodesToRuns(child.content));
      }
    }
    items.push(runs.length > 0 ? runs : [{ text: "" }]);
  }
  return items;
}

/**
 * Converts TipTap JSONContent into the canonical BlogContentDocument AST
 * persisted to Google Docs.
 */
export function tipTapToBlogContent(doc: TipTapNode): BlogContentDocument {
  const blocks: ContentBlock[] = [];

  for (const node of doc.content ?? []) {
    switch (node.type) {
      case "paragraph": {
        const runs = tipTapTextNodesToRuns(node.content);
        blocks.push({ type: "paragraph", runs });
        break;
      }
      case "heading": {
        const rawLevel = Number(node.attrs?.level ?? 2);
        const level = (Math.min(6, Math.max(1, rawLevel)) as 1 | 2 | 3 | 4 | 5 | 6);
        blocks.push({
          type: "heading",
          level,
          runs: tipTapTextNodesToRuns(node.content),
        });
        break;
      }
      case "bulletList": {
        blocks.push({ type: "bulletList", items: extractListItemRuns(node) });
        break;
      }
      case "orderedList": {
        blocks.push({ type: "orderedList", items: extractListItemRuns(node) });
        break;
      }
      case "blockquote": {
        const runs: InlineRun[] = [];
        for (const child of node.content ?? []) {
          if (child.type === "paragraph") {
            runs.push(...tipTapTextNodesToRuns(child.content));
          }
        }
        blocks.push({ type: "blockquote", runs });
        break;
      }
      case "codeBlock": {
        const code = (node.content ?? []).map((c) => c.text ?? "").join("");
        const language =
          typeof node.attrs?.language === "string" && node.attrs.language
            ? node.attrs.language
            : "text";
        blocks.push({ type: "codeBlock", language, code });
        break;
      }
      case "image": {
        const src = typeof node.attrs?.src === "string" ? node.attrs.src : "";
        const mediaId =
          typeof node.attrs?.mediaId === "string" && node.attrs.mediaId
            ? node.attrs.mediaId
            : src;
        const alt = typeof node.attrs?.alt === "string" ? node.attrs.alt : "";
        const caption = typeof node.attrs?.title === "string" ? node.attrs.title : undefined;
        if (mediaId) {
          blocks.push({ type: "image", mediaId, alt, caption });
        }
        break;
      }
      case "horizontalRule": {
        blocks.push({ type: "divider" });
        break;
      }
      default: {
        if (node.content) {
          const runs = tipTapTextNodesToRuns(node.content);
          if (runs.length > 0) {
            blocks.push({ type: "paragraph", runs });
          }
        }
        break;
      }
    }
  }

  return {
    schemaVersion: 1,
    blocks: blocks.length > 0 ? blocks : [{ type: "paragraph", runs: [{ text: "" }] }],
  };
}

/**
 * Converts a BlogContentDocument AST reconstructed from Google Docs back into TipTap JSONContent.
 */
export function blogContentToTipTap(doc: BlogContentDocument): TipTapNode {
  const content: TipTapNode[] = [];

  for (const block of doc.blocks) {
    switch (block.type) {
      case "paragraph": {
        const children = runsToTipTapTextNodes(block.runs);
        content.push(
          children.length > 0 ? { type: "paragraph", content: children } : { type: "paragraph" }
        );
        break;
      }
      case "heading": {
        content.push({
          type: "heading",
          attrs: { level: block.level },
          content: runsToTipTapTextNodes(block.runs),
        });
        break;
      }
      case "bulletList": {
        content.push({
          type: "bulletList",
          content: block.items.map((runs) => ({
            type: "listItem",
            content: [{ type: "paragraph", content: runsToTipTapTextNodes(runs) }],
          })),
        });
        break;
      }
      case "orderedList": {
        content.push({
          type: "orderedList",
          content: block.items.map((runs) => ({
            type: "listItem",
            content: [{ type: "paragraph", content: runsToTipTapTextNodes(runs) }],
          })),
        });
        break;
      }
      case "blockquote": {
        content.push({
          type: "blockquote",
          content: [{ type: "paragraph", content: runsToTipTapTextNodes(block.runs) }],
        });
        break;
      }
      case "codeBlock": {
        content.push({
          type: "codeBlock",
          attrs: { language: block.language },
          content: block.code ? [{ type: "text", text: block.code }] : [],
        });
        break;
      }
      case "image": {
        content.push({
          type: "image",
          attrs: {
            src: block.mediaId.startsWith("http")
              ? block.mediaId
              : `/api/media/${block.mediaId}/file`,
            mediaId: block.mediaId,
            alt: block.alt,
            title: block.caption ?? "",
          },
        });
        break;
      }
      case "embed": {
        content.push({
          type: "paragraph",
          content: [
            {
              type: "text",
              text: block.url,
              marks: [{ type: "link", attrs: { href: block.url } }],
            },
          ],
        });
        break;
      }
      case "pdfDownload": {
        content.push({
          type: "paragraph",
          content: [{ type: "text", text: `[PDF: ${block.label}] (${block.mediaId})` }],
        });
        break;
      }
      case "divider": {
        content.push({ type: "horizontalRule" });
        break;
      }
    }
  }

  return {
    type: "doc",
    content: content.length > 0 ? content : [{ type: "paragraph" }],
  };
}
