import { Download } from "lucide-react";
import type { BlogContentDocument, InlineRun } from "@/lib/google/docs-serializer";
import { slugify } from "@/lib/utils";

function isSafeHref(url: string | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (
    trimmed.startsWith("/") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("mailto:")
  ) {
    return trimmed;
  }
  return null;
}

function getEmbedUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.hostname.includes("youtube.com") && parsed.searchParams.get("v")) {
      return `https://www.youtube.com/embed/${parsed.searchParams.get("v")}`;
    }
    if (parsed.hostname === "youtu.be" && parsed.pathname.length > 1) {
      return `https://www.youtube.com/embed/${parsed.pathname.slice(1)}`;
    }
    if (parsed.hostname.includes("vimeo.com") && /^\/\d+$/.test(parsed.pathname)) {
      return `https://player.vimeo.com/video${parsed.pathname}`;
    }
    return null;
  } catch {
    return null;
  }
}

function renderInlineRuns(runs: InlineRun[]) {
  return runs.map((run, idx) => {
    let node: React.ReactNode = run.text;

    if (run.code) {
      node = (
        <code key={`c-${idx}`} className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.875em]">
          {node}
        </code>
      );
    }
    if (run.bold) {
      node = <strong key={`b-${idx}`}>{node}</strong>;
    }
    if (run.italic) {
      node = <em key={`i-${idx}`}>{node}</em>;
    }
    if (run.strikethrough) {
      node = <del key={`s-${idx}`}>{node}</del>;
    }
    const safeHref = isSafeHref(run.linkHref);
    if (safeHref) {
      const external = safeHref.startsWith("http");
      node = (
        <a
          key={`a-${idx}`}
          href={safeHref}
          target={external ? "_blank" : undefined}
          rel={external ? "noopener noreferrer nofollow" : undefined}
          className="text-primary underline underline-offset-4 hover:opacity-80"
        >
          {node}
        </a>
      );
    }

    return <span key={idx}>{node}</span>;
  });
}

export function DocContentRenderer({ document }: { document: BlogContentDocument }) {
  return (
    <div className="space-y-5 text-base leading-7 text-foreground/90">
      {document.blocks.map((block, index) => {
        switch (block.type) {
          case "paragraph": {
            const text = block.runs.map((r) => r.text).join("").trim();
            if (!text) return null;
            return <p key={index}>{renderInlineRuns(block.runs)}</p>;
          }
          case "heading": {
            const plain = block.runs.map((r) => r.text).join("");
            const id = slugify(plain) || `heading-${index}`;
            const children = renderInlineRuns(block.runs);
            if (block.level === 1) {
              return (
                <h1 key={index} id={id} className="scroll-mt-20 pt-4 text-3xl font-bold tracking-tight">
                  {children}
                </h1>
              );
            }
            if (block.level === 2) {
              return (
                <h2 key={index} id={id} className="scroll-mt-20 pt-4 text-2xl font-bold tracking-tight">
                  {children}
                </h2>
              );
            }
            if (block.level === 3) {
              return (
                <h3 key={index} id={id} className="scroll-mt-20 pt-3 text-xl font-semibold">
                  {children}
                </h3>
              );
            }
            return (
              <h4 key={index} id={id} className="scroll-mt-20 pt-2 text-lg font-semibold">
                {children}
              </h4>
            );
          }
          case "bulletList":
            return (
              <ul key={index} className="list-disc space-y-1.5 pl-6">
                {block.items.map((itemRuns, itemIdx) => (
                  <li key={itemIdx}>{renderInlineRuns(itemRuns)}</li>
                ))}
              </ul>
            );
          case "orderedList":
            return (
              <ol key={index} className="list-decimal space-y-1.5 pl-6">
                {block.items.map((itemRuns, itemIdx) => (
                  <li key={itemIdx}>{renderInlineRuns(itemRuns)}</li>
                ))}
              </ol>
            );
          case "blockquote":
            return (
              <blockquote
                key={index}
                className="border-l-4 border-primary/60 bg-muted/40 py-2 pr-4 pl-4 italic text-muted-foreground"
              >
                {renderInlineRuns(block.runs)}
              </blockquote>
            );
          case "codeBlock":
            return (
              <pre
                key={index}
                className="overflow-x-auto rounded-lg border border-border bg-zinc-950 p-4 font-mono text-xs text-zinc-100"
              >
                <code>{block.code}</code>
              </pre>
            );
          case "image": {
            const src = block.mediaId.startsWith("http")
              ? isSafeHref(block.mediaId)
              : `/api/media/${block.mediaId}/file`;
            if (!src) return null;
            return (
              <figure key={index} className="my-6 space-y-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={src}
                  alt={block.alt || "Article image"}
                  loading="lazy"
                  className="max-h-[540px] w-full rounded-lg border border-border object-cover"
                />
                {block.caption ? (
                  <figcaption className="text-center text-xs text-muted-foreground">
                    {block.caption}
                  </figcaption>
                ) : null}
              </figure>
            );
          }
          case "pdfDownload":
            return (
              <div
                key={index}
                className="flex items-center justify-between gap-4 rounded-lg border border-border bg-muted/40 p-4"
              >
                <div>
                  <p className="text-sm font-medium">{block.label}</p>
                  <p className="text-xs text-muted-foreground">PDF Document</p>
                </div>
                <a
                  href={`/api/media/${block.mediaId}/file?download=1`}
                  className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                >
                  <Download className="h-4 w-4" />
                  Download PDF
                </a>
              </div>
            );
          case "embed": {
            const iframeSrc = getEmbedUrl(block.url);
            if (iframeSrc) {
              return (
                <div key={index} className="aspect-video overflow-hidden rounded-lg border border-border">
                  <iframe
                    src={iframeSrc}
                    title="Embedded video"
                    allowFullScreen
                    loading="lazy"
                    className="h-full w-full"
                  />
                </div>
              );
            }
            if (block.url.startsWith("/api/media/")) {
              return (
                <video
                  key={index}
                  controls
                  preload="metadata"
                  src={block.url}
                  className="w-full rounded-lg border border-border"
                />
              );
            }
            const safeLink = isSafeHref(block.url);
            return safeLink ? (
              <p key={index}>
                <a
                  href={safeLink}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="text-primary underline"
                >
                  {safeLink}
                </a>
              </p>
            ) : null;
          }
          case "divider":
            return <hr key={index} className="my-6 border-border" />;
        }
      })}
    </div>
  );
}
