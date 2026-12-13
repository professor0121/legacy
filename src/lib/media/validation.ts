import { createHash } from "node:crypto";
import { extname } from "node:path";

export type MediaCategory = "image" | "pdf" | "video" | "other";

export interface AllowedMediaSpec {
  mimeType: string;
  extensions: string[];
  category: MediaCategory;
  maxBytes: number;
}

export const ALLOWED_MEDIA_SPECS: readonly AllowedMediaSpec[] = [
  {
    mimeType: "image/jpeg",
    extensions: [".jpg", ".jpeg"],
    category: "image",
    maxBytes: 10 * 1024 * 1024,
  },
  {
    mimeType: "image/png",
    extensions: [".png"],
    category: "image",
    maxBytes: 10 * 1024 * 1024,
  },
  {
    mimeType: "image/webp",
    extensions: [".webp"],
    category: "image",
    maxBytes: 10 * 1024 * 1024,
  },
  {
    mimeType: "image/avif",
    extensions: [".avif"],
    category: "image",
    maxBytes: 10 * 1024 * 1024,
  },
  {
    mimeType: "image/gif",
    extensions: [".gif"],
    category: "image",
    maxBytes: 10 * 1024 * 1024,
  },
  {
    mimeType: "image/svg+xml",
    extensions: [".svg"],
    category: "image",
    maxBytes: 512 * 1024,
  },
  {
    mimeType: "application/pdf",
    extensions: [".pdf"],
    category: "pdf",
    maxBytes: 25 * 1024 * 1024,
  },
  {
    mimeType: "video/mp4",
    extensions: [".mp4"],
    category: "video",
    maxBytes: 100 * 1024 * 1024,
  },
  {
    mimeType: "video/webm",
    extensions: [".webm"],
    category: "video",
    maxBytes: 100 * 1024 * 1024,
  },
];

export class MediaValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MediaValidationError";
  }
}

export function sanitizeUploadFilename(originalName: string): string {
  const base = originalName.split(/[/\\]/).pop() ?? "file";
  const ext = extname(base).toLowerCase().replace(/[^a-z0-9.]/g, "");
  const stem = base
    .slice(0, base.length - extname(base).length)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

  return `${stem || "asset"}${ext}`;
}

export function verifyFileMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 4) return false;

  switch (mimeType) {
    case "image/jpeg":
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case "image/png":
      return (
        buffer.length >= 8 &&
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
      );
    case "image/gif": {
      const head = buffer.subarray(0, 4).toString("ascii");
      return head === "GIF8";
    }
    case "image/webp": {
      if (buffer.length < 12) return false;
      return (
        buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
        buffer.subarray(8, 12).toString("ascii") === "WEBP"
      );
    }
    case "image/avif":
    case "video/mp4": {
      if (buffer.length < 12) return false;
      return buffer.subarray(4, 8).toString("ascii") === "ftyp";
    }
    case "video/webm":
      return (
        buffer[0] === 0x1a &&
        buffer[1] === 0x45 &&
        buffer[2] === 0xdf &&
        buffer[3] === 0xa3
      );
    case "application/pdf":
      return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
    case "image/svg+xml": {
      if (buffer.includes(0x00)) return false;
      const text = buffer.toString("utf8").trim().toLowerCase();
      return text.includes("<svg");
    }
    default:
      return false;
  }
}

const MIME_ALIASES: Record<string, string> = {
  "image/jpg": "image/jpeg",
  "image/pjpeg": "image/jpeg",
  "image/x-png": "image/png",
};

export function validateMediaUpload(input: {
  originalName: string;
  mimeType: string;
  buffer: Buffer;
}): { spec: AllowedMediaSpec; safeFileName: string; sha256: string } {
  const rawMime = input.mimeType.trim().toLowerCase().split(";")[0] ?? "";
  const normalizedMime = MIME_ALIASES[rawMime] ?? rawMime;
  const ext = extname(input.originalName).toLowerCase();

  const spec =
    normalizedMime === "" || normalizedMime === "application/octet-stream"
      ? ALLOWED_MEDIA_SPECS.find((item) => item.extensions.includes(ext))
      : ALLOWED_MEDIA_SPECS.find(
          (item) => item.mimeType === normalizedMime && item.extensions.includes(ext)
        );

  if (!spec) {
    throw new MediaValidationError(
      `Unsupported or mismatched file type (${normalizedMime || "unknown"}, ext "${ext || "none"}").`
    );
  }

  if (input.buffer.length === 0) {
    throw new MediaValidationError("Uploaded file is empty.");
  }

  if (input.buffer.length > spec.maxBytes) {
    throw new MediaValidationError(
      `File exceeds maximum allowed size (${Math.round(spec.maxBytes / (1024 * 1024))} MB).`
    );
  }

  if (!verifyFileMagicBytes(input.buffer, spec.mimeType)) {
    throw new MediaValidationError(
      `File contents do not match declared MIME type "${spec.mimeType}".`
    );
  }

  const safeFileName = sanitizeUploadFilename(input.originalName);
  const sha256 = createHash("sha256").update(input.buffer).digest("hex");

  return { spec, safeFileName, sha256 };
}
