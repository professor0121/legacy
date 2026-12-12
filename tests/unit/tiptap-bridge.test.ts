import { describe, expect, it } from "vitest";
import {
  blogContentToTipTap,
  tipTapToBlogContent,
  type TipTapNode,
} from "@/lib/google/tiptap-bridge";

describe("TipTap JSON <-> BlogContentDocument bridge", () => {
  it("converts rich TipTap editor JSON into BlogContentDocument and back losslessly", () => {
    const editorJson: TipTapNode = {
      type: "doc",
      content: [
        {
          type: "heading",
          attrs: { level: 2 },
          content: [{ type: "text", text: "Phase 4 Editorial Workflow" }],
        },
        {
          type: "paragraph",
          content: [
            { type: "text", text: "Hello " },
            {
              type: "text",
              text: "WorkspacePress",
              marks: [{ type: "bold" }, { type: "link", attrs: { href: "https://example.com" } }],
            },
            { type: "text", text: "!" },
          ],
        },
        {
          type: "bulletList",
          content: [
            {
              type: "listItem",
              content: [{ type: "paragraph", content: [{ type: "text", text: "Draft" }] }],
            },
            {
              type: "listItem",
              content: [{ type: "paragraph", content: [{ type: "text", text: "Schedule" }] }],
            },
          ],
        },
        {
          type: "codeBlock",
          attrs: { language: "ts" },
          content: [{ type: "text", text: "const x = 1;" }],
        },
        { type: "horizontalRule" },
      ],
    };

    const ast = tipTapToBlogContent(editorJson);
    expect(ast.schemaVersion).toBe(1);
    expect(ast.blocks).toHaveLength(5);
    expect(ast.blocks[0]).toEqual({
      type: "heading",
      level: 2,
      runs: [{ text: "Phase 4 Editorial Workflow" }],
    });
    expect(ast.blocks[3]).toEqual({
      type: "codeBlock",
      language: "ts",
      code: "const x = 1;",
    });

    const roundTrippedTipTap = blogContentToTipTap(ast);
    const secondAst = tipTapToBlogContent(roundTrippedTipTap);
    expect(secondAst).toEqual(ast);
  });
});
