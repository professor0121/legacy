import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DocContentRenderer } from "@/components/blog/doc-content-renderer";

describe("DocContentRenderer", () => {
  it("renders headings with TOC anchor ids and strips unsafe javascript: links", () => {
    render(
      <DocContentRenderer
        document={{
          schemaVersion: 1,
          blocks: [
            { type: "heading", level: 2, runs: [{ text: "Getting Started" }] },
            {
              type: "paragraph",
              runs: [
                { text: "Safe", linkHref: "https://example.com" },
                { text: " " },
                { text: "Unsafe", linkHref: "javascript:alert(1)" },
              ],
            },
            { type: "pdfDownload", mediaId: "pdf-123", label: "Architecture Spec" },
          ],
        }}
      />
    );

    const heading = screen.getByRole("heading", { name: "Getting Started" });
    expect(heading).toHaveAttribute("id", "getting-started");

    const safeLink = screen.getByRole("link", { name: "Safe" });
    expect(safeLink).toHaveAttribute("href", "https://example.com");

    expect(screen.queryByRole("link", { name: "Unsafe" })).toBeNull();
    expect(screen.getByText("Unsafe")).toBeInTheDocument();

    const downloadLink = screen.getByRole("link", { name: /Download PDF/i });
    expect(downloadLink).toHaveAttribute("href", "/api/media/pdf-123/file?download=1");
  });
});
