import { describe, expect, it } from "vitest";
import { sanitizeSvgContent, SvgSanitizationError } from "@/lib/media/svg-sanitizer";
import {
  MediaValidationError,
  sanitizeUploadFilename,
  validateMediaUpload,
} from "@/lib/media/validation";

describe("Media upload validation and SVG sanitization", () => {
  it("accepts valid PNG and PDF magic bytes and rejects disguised executables", () => {
    const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const res = validateMediaUpload({
      originalName: "../../folder/Logo Test.png",
      mimeType: "image/png",
      buffer: validPng,
    });
    expect(res.safeFileName).toBe("logo-test.png");
    expect(res.spec.category).toBe("image");

    const validPdf = Buffer.from("%PDF-1.7\n1 0 obj", "ascii");
    const pdfRes = validateMediaUpload({
      originalName: "guide.pdf",
      mimeType: "application/pdf",
      buffer: validPdf,
    });
    expect(pdfRes.spec.category).toBe("pdf");

    const spoofedPng = Buffer.from("<script>alert(1)</script>", "utf8");
    expect(() =>
      validateMediaUpload({
        originalName: "evil.png",
        mimeType: "image/png",
        buffer: spoofedPng,
      })
    ).toThrow(MediaValidationError);

    // MIME alias & empty browser MIME still enforce magic bytes
    const validJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const jpgAlias = validateMediaUpload({
      originalName: "photo.jpg",
      mimeType: "image/jpg",
      buffer: validJpeg,
    });
    expect(jpgAlias.spec.mimeType).toBe("image/jpeg");

    const emptyMime = validateMediaUpload({
      originalName: "photo.png",
      mimeType: "",
      buffer: validPng,
    });
    expect(emptyMime.spec.mimeType).toBe("image/png");
  });

  it("sanitizes dangerous scripts, event handlers, and SSRF <use> tags in SVGs", () => {
    const dirtySvg = `
      <!DOCTYPE svg>
      <svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)">
        <script>alert('xss')</script>
        <foreignObject><div>html</div></foreignObject>
        <use href="https://evil.example/payload.svg#x" />
        <a xlink:href="javascript:alert(1)"><circle cx="10" cy="10" r="5" onclick="steal()" /></a>
      </svg>
    `;

    const clean = sanitizeSvgContent(dirtySvg);
    expect(clean.toLowerCase()).not.toContain("<script");
    expect(clean.toLowerCase()).not.toContain("onload");
    expect(clean.toLowerCase()).not.toContain("onclick");
    expect(clean.toLowerCase()).not.toContain("javascript:");
    expect(clean.toLowerCase()).not.toContain("foreignobject");
    expect(clean.toLowerCase()).not.toContain("https://evil.example");
    expect(clean).toContain("<circle");

    expect(() => sanitizeSvgContent("<div>not svg</div>")).toThrow(SvgSanitizationError);
    expect(sanitizeUploadFilename("../../../etc/passwd.jpg")).toBe("passwd.jpg");
  });
});
